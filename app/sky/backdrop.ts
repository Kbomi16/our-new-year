import {
  AdditiveBlending, BackSide, BufferGeometry, CircleGeometry, Float32BufferAttribute, Group, Mesh,
  NormalBlending, Points, ShaderMaterial, SphereGeometry, type IUniform,
} from "three";
import { seeded } from "../../lib/random";
import { noiseGlsl, raw, skyGlsl } from "./glsl";

export type Shared = Record<
  "uTime" | "uDawn" | "uDim" | "uBright" | "uFlash" | "uPixel" | "uSway" | "uLift" | "uArrive" | "uReturning",
  IUniform<number>
>;

function sky(shared: Shared) {
  const mesh = new Mesh(new SphereGeometry(300, 48, 32), new ShaderMaterial({
    uniforms: shared,
    side: BackSide,
    depthWrite: false,
    depthTest: false,
    transparent: true,
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * viewMatrix * vec4(cameraPosition + position, 1.0);
      }`,
    fragmentShader: `
      uniform float uDawn, uDim, uFlash, uTime;
      varying vec3 vDir;
      ${skyGlsl} ${noiseGlsl}
      void main() {
        vec3 dir = normalize(vDir);
        float y = max(dir.y, 0.0);
        float azimuth = atan(dir.x, -dir.z);
        float cloud = noise(vec2(azimuth * 2.2 + uTime * 0.004, y * 5.0)) - 0.5;
        float band = smoothstep(0.02, 0.2, y) * (1.0 - smoothstep(0.4, 0.62, y));
        vec3 color = mix(nightSky(clamp(y + cloud * 0.13 * band, 0.0, 1.0)), dawnSky(clamp(y + cloud * 0.05 * band, 0.0, 1.0)), uDawn);
        vec3 sun = sunDirection(uDawn);
        float angle = acos(clamp(dot(dir, sun), -1.0, 1.0));
        float lit = smoothstep(0.02, 0.55, uDawn);
        color += vec3(1.0, 0.62, 0.32) * exp(-angle * 5.5) * 0.42 * lit;
        color = mix(color, vec3(1.0, 0.95, 0.78), exp(-max(angle - 0.055, 0.0) * 20.0) * 0.62 * lit);
        color = mix(color, vec3(1.0, 0.985, 0.92), (1.0 - smoothstep(0.052, 0.058, angle)) * lit);
        color += vec3(0.42, 0.26, 0.2) * uFlash * (0.35 + y);
        // 넓은 그라데이션에 띠가 생기지 않도록 아주 옅은 잡음을 섞습니다.
        color += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
        gl_FragColor = vec4(color * uDim, 1.0);
      }`,
  }));
  mesh.renderOrder = 0;
  mesh.frustumCulled = false;
  return mesh;
}

function lake(shared: Shared) {
  const mesh = new Mesh(new CircleGeometry(420, 64), new ShaderMaterial({
    uniforms: shared,
    depthWrite: false,
    transparent: true,
    vertexShader: `
      varying vec3 vWorld;
      void main() {
        vWorld = vec3(position.x, 0.0, -position.y);
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: `
      uniform float uDawn, uDim, uFlash, uTime;
      varying vec3 vWorld;
      ${skyGlsl} ${noiseGlsl}
      void main() {
        vec3 dir = vWorld - cameraPosition;
        float range = length(dir);
        dir /= range;
        float down = clamp(-dir.y, 0.0, 1.0);
        vec3 color = mix(nightLake(down), dawnLake(down), uDawn);
        vec2 flow = vec2(vWorld.x * 0.11, vWorld.z * 0.85);
        float wave = noise(flow + vec2(uTime * 0.13, uTime * 0.42)) + 0.5 * noise(flow * 2.3 - vec2(uTime * 0.1, uTime * 0.3)) - 0.75;
        float line = noise(vec2(vWorld.x * 0.02, down * 420.0 + uTime * 0.25)) - 0.5;
        float near = 1.0 - smoothstep(30.0, 110.0, range);
        color += mix(vec3(0.16, 0.07, 0.13), vec3(0.2, 0.15, 0.11), uDawn) * (wave * 0.55 * near + line * 0.36 * (1.0 - near));
        float side = abs(atan(dir.x, -dir.z));
        float width = 0.05 + down * 0.42;
        float glitter = smoothstep(0.3, 0.85, wave * 0.6 * near + line * (1.0 - near) + 0.62);
        color += vec3(1.0, 0.8, 0.5) * exp(-side * side / (width * width)) * (0.25 + 0.75 * glitter) * 0.62
          * smoothstep(0.35, 1.0, uDawn) * (1.0 - smoothstep(0.1, 0.5, down));
        color += vec3(0.5, 0.26, 0.2) * uFlash * (0.4 + wave * 0.5);
        gl_FragColor = vec4(color * uDim, 1.0);
      }`,
  }));
  mesh.renderOrder = 1;
  mesh.frustumCulled = false;
  return mesh;
}

/** 고정된 시드로 만든 분위기용 빛입니다. 실제 풍등 수에 넣지 않고 눌러지지도 않습니다. */
function lights(count: number) {
  const random = seeded("haedoji-bokeh");
  const position: number[] = [], color: number[] = [], seed: number[] = [], size: number[] = [];
  const palette = ["#ffdf9e", "#fff0d8", "#ffcf96", "#ffe4b4"].map(raw);
  for (let i = 0; i < count; i++) {
    const azimuth = (random() * 2 - 1) * 2.05;
    const elevation = 0.015 + 0.66 * random() ** 1.15;
    const radius = 170;
    position.push(
      Math.sin(azimuth) * Math.cos(elevation) * radius,
      4 + Math.sin(elevation) * radius,
      -Math.cos(azimuth) * Math.cos(elevation) * radius,
    );
    const tone = palette[Math.floor(random() * palette.length)];
    color.push(tone.r, tone.g, tone.b);
    seed.push(random());
    size.push(7 + 20 * random() ** 2.2);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(position, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(color, 3));
  geometry.setAttribute("aSeed", new Float32BufferAttribute(seed, 1));
  geometry.setAttribute("aSize", new Float32BufferAttribute(size, 1));
  return geometry;
}

function bokeh(shared: Shared, geometry: BufferGeometry, mirror: boolean) {
  const points = new Points(geometry, new ShaderMaterial({
    uniforms: shared,
    vertexColors: true,
    depthWrite: false,
    depthTest: false,
    transparent: true,
    blending: NormalBlending,
    vertexShader: `
      attribute float aSeed, aSize;
      uniform float uTime, uPixel, uSway;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vec3 p = position;
        p.x += sin(uTime * 0.11 + aSeed * 50.0) * 1.6 * uSway;
        p.y += sin(uTime * 0.17 + aSeed * 90.0) * 1.3 * uSway;
        ${mirror ? "p.y = -p.y; p.x += sin(p.y * 0.6 + uTime) * 0.7;" : ""}
        vColor = color;
        vAlpha = (0.42 + 0.42 * fract(aSeed * 7.3)) * (0.88 + 0.12 * sin(uTime * (0.4 + aSeed) + aSeed * 60.0));
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        gl_PointSize = aSize * uPixel * 1.7;
      }`,
    fragmentShader: `
      uniform float uDawn, uDim;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        float r = length(gl_PointCoord - 0.5) * 2.0;
        float disc = 1.0 - smoothstep(0.55, 0.6, r);
        float shape = disc * (0.78 + 0.22 * smoothstep(0.3, 0.56, r)) + (1.0 - disc) * 0.16 * pow(max(1.0 - r, 0.0) / 0.42, 2.0);
        float alpha = shape * vAlpha * mix(1.0, 0.5, uDawn)${mirror ? " * 0.36" : ""};
        vec3 color = ${mirror ? "mix(vColor * vec3(1.0, 0.62, 0.52), vColor, uDawn)" : "vColor"};
        gl_FragColor = vec4(color * uDim, alpha);
      }`,
  }));
  points.renderOrder = 2;
  points.frustumCulled = false;
  return points;
}

function stars(shared: Shared) {
  const random = seeded("haedoji-stars");
  const position: number[] = [], seed: number[] = [];
  for (let i = 0; i < 620; i++) {
    const azimuth = (random() * 2 - 1) * Math.PI;
    const y = 0.16 + 0.84 * random();
    const flat = Math.sqrt(1 - y * y);
    position.push(Math.sin(azimuth) * flat * 280, y * 280, -Math.cos(azimuth) * flat * 280);
    seed.push(random());
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(position, 3));
  geometry.setAttribute("aSeed", new Float32BufferAttribute(seed, 1));
  const points = new Points(geometry, new ShaderMaterial({
    uniforms: shared,
    depthWrite: false,
    depthTest: false,
    transparent: true,
    blending: AdditiveBlending,
    vertexShader: `
      attribute float aSeed;
      uniform float uTime, uPixel;
      varying float vAlpha;
      void main() {
        vAlpha = (0.25 + 0.6 * aSeed) * (0.7 + 0.3 * sin(uTime * (0.6 + aSeed * 1.7) + aSeed * 80.0));
        gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
        gl_PointSize = (1.6 + 2.2 * aSeed * aSeed) * uPixel;
      }`,
    fragmentShader: `
      uniform float uDawn, uDim;
      varying float vAlpha;
      void main() {
        float r = length(gl_PointCoord - 0.5) * 2.0;
        gl_FragColor = vec4(vec3(1.0, 0.95, 0.9), (1.0 - smoothstep(0.2, 1.0, r)) * vAlpha * (1.0 - uDawn) * uDim);
      }`,
  }));
  points.renderOrder = 2;
  points.frustumCulled = false;
  return points;
}

export function createBackdrop(shared: Shared, mobile: boolean) {
  const group = new Group();
  const total = mobile ? 1500 : 2000;
  const geometry = lights(total);
  const front = bokeh(shared, geometry, false);
  const mirrored = bokeh(shared, geometry, true);
  group.add(sky(shared), lake(shared), stars(shared), front, mirrored);
  return {
    group,
    setQuality(quality: number) {
      mirrored.visible = quality > 0;
      geometry.setDrawRange(0, quality > 0 ? total : Math.round(total * 0.6));
    },
  };
}
