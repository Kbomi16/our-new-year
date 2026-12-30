import {
  AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, Color, DoubleSide, Group, Mesh,
  PlaneGeometry, Points, ShaderMaterial, SphereGeometry, type IUniform,
} from "three";
import { seeded } from "../../lib/random";
import { noiseGlsl, raw, skyGlsl } from "./glsl";

export type Shared = Record<"uTime" | "uDawn" | "uSun" | "uDim" | "uPixel" | "uCalm" | "uDetail" | "uStars", IUniform<number>>;

const uniforms = (shared: Shared) => ({ ...shared });

function skyMaterial(shared: Shared) {
  return new ShaderMaterial({
    uniforms: uniforms(shared),
    side: BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = position;
        vec4 clip = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = clip.xyww;
      }`,
    fragmentShader: `
      uniform float uDawn, uSun, uDim, uDetail;
      varying vec3 vDir;
      ${noiseGlsl}
      ${skyGlsl}
      void main() {
        vec3 d = normalize(vDir);
        vec3 color = detailedSky(d, uDawn, uSun, uDetail);
        color += (hash(gl_FragCoord.xy) - 0.5) * 1.5 / 255.0;
        float dim = mix(mix(1.0, uDim, 0.85), 1.0, brightDawn(uDawn));
        gl_FragColor = vec4(color * dim, 1.0);
      }`,
  });
}

function ridgeHeight(a: number, seed: number, peak: number, forest: boolean) {
  const random = seeded(seed);
  const peaks = [{ at: 0, left: 0.34, right: 0.42, height: 1 }];
  const count = 8 + Math.floor(random() * 4);
  for (let i = 0; i < count; i++) {
    peaks.push({
      at: random() * Math.PI * 2,
      left: 0.16 + random() * 0.38,
      right: 0.16 + random() * 0.38,
      height: 0.42 + random() * 0.5,
    });
  }
  let alt = peak * 0.26;
  for (const item of peaks) {
    let gap = a - item.at;
    if (gap > Math.PI) gap -= Math.PI * 2;
    if (gap < -Math.PI) gap += Math.PI * 2;
    const width = gap < 0 ? item.left : item.right;
    const t = Math.max(0, 1 - Math.abs(gap) / width);
    alt = Math.max(alt, peak * item.height * Math.pow(t, 0.72));
  }
  alt += peak * 0.07 * Math.sin(a * 17 + seed) + peak * 0.04 * Math.sin(a * 31 + seed * 0.7) + peak * 0.02 * Math.sin(a * 53);
  if (forest && a > 0.7 && a < 2.4) alt += 0.16 * Math.sin(a * 37.0) * Math.sin(a * 9.0);
  return Math.max(0.35, alt);
}

/** 360도로 이어지는 산 능선입니다. 북쪽 주봉이 가장 높습니다. */
function ridge(radius: number, peak: number, seed: number, segments: number, forest: boolean) {
  const positions: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= segments; i++) {
    const a = i / segments * Math.PI * 2;
    const alt = ridgeHeight(a, seed, peak, forest) * Math.PI / 180;
    const h = 1.7 + Math.tan(alt) * radius;
    const x = Math.sin(a) * radius, z = -Math.cos(a) * radius;
    positions.push(x, h, z, x, -8, z);
    if (i < segments) {
      const k = i * 2;
      index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
  geometry.setIndex(index);
  geometry.computeBoundingSphere();
  return geometry;
}

function mountainMaterial(shared: Shared, night: string, day: string, haze: number, mirror: boolean) {
  return new ShaderMaterial({
    uniforms: {
      ...shared,
      uNight: { value: raw(night) },
      uDay: { value: raw(day) },
      uHaze: { value: haze },
      uMirror: { value: mirror ? 1 : 0 },
    },
    side: DoubleSide,
    transparent: mirror,
    depthWrite: !mirror,
    vertexShader: `
      varying float vY;
      varying vec3 vDir;
      varying float vDepth;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vY = world.y;
        vDepth = -world.z;
        vDir = world.xyz - cameraPosition;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `
      uniform float uDawn, uSun, uHaze, uDim, uMirror;
      uniform vec3 uNight, uDay;
      varying float vY;
      varying vec3 vDir;
      varying float vDepth;
      ${noiseGlsl}
      ${skyGlsl}
      void main() {
        float bright = brightDawn(uDawn);
        vec3 color = mix(uNight, uDay, bright);
        float valley = 1.0 - smoothstep(-2.0, 18.0, vY);
        float haze = uHaze * mix(1.0, 1.35, bright) * mix(0.45, 1.15, valley);
        vec3 fog = mix(vec3(0.255, 0.271, 0.412), vec3(0.922, 0.827, 0.827), bright);
        color = mix(color, fog, clamp(haze, 0.0, 0.8));
        float alpha = 1.0;
        if (uMirror > 0.5) {
          alpha = mix(0.42, 0.25, bright) * smoothstep(-90.0, -4.0, vY);
          if (alpha < 0.01) discard;
        }
        gl_FragColor = vec4(color * uDim, alpha);
      }`,
  });
}

function lakeMaterial(shared: Shared) {
  return new ShaderMaterial({
    uniforms: uniforms(shared),
    vertexShader: `
      varying vec3 vWorld;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `
      uniform float uTime, uDawn, uSun, uDim, uCalm;
      varying vec3 vWorld;
      ${noiseGlsl}
      ${skyGlsl}
      void main() {
        vec3 view = vWorld - cameraPosition;
        float dist = length(view.xz);
        vec3 d = normalize(view);
        float ripple = (noise(vec2(vWorld.x * 0.08, vWorld.z * 0.16 + uTime * 0.04)) - 0.5) * 0.03 * (1.0 - uCalm);
        float bright = brightDawn(uDawn);
        float north = max(dot(normalize(vec3(d.x, 0.0, d.z + ripple)), vec3(0.0, 0.0, -1.0)), 0.0);
        vec3 night = vec3(0.067, 0.090, 0.192);
        vec3 farWater = mix(vec3(0.718, 0.651, 0.827), vec3(0.937, 0.761, 0.627), north * 0.82);
        vec3 nearWater = mix(vec3(0.490, 0.451, 0.647), vec3(0.667, 0.537, 0.592), north);
        float depth = smoothstep(0.0, 0.24, max(-d.y, 0.0));
        vec3 day = mix(farWater, nearWater, depth);
        vec3 color = mix(night, day, bright);
        vec3 s = sunDirection(uSun);
        float side = abs(d.x - s.x * 0.15);
        float path = exp(-pow(side / (0.035 + depth * 0.22), 2.0));
        float wide = exp(-pow(side / (0.12 + depth * 0.65), 2.0));
        float wave = 0.82 + 0.18 * noise(vec2(vWorld.x * 0.4, vWorld.z * 0.2 - uTime * 0.2 * (1.0 - uCalm)));
        float shine = (path * 0.70 + wide * 0.30) * wave * smoothstep(0.0, 0.65, uSun) * mix(1.0, 0.60, depth);
        color = mix(color, vec3(1.0, 0.969, 0.878), min(0.92, shine));
        color = mix(color, baseSky(normalize(vec3(d.x, 0.02, d.z)), uDawn, uSun), smoothstep(180.0, 620.0, dist) * 0.35);
        gl_FragColor = vec4(color * uDim, 1.0);
      }`,
  });
}

function fieldStars(shared: Shared, count: number) {
  const TAU = Math.PI * 2;
  const random = seeded("background-stars-2027");
  const positions = new Float32Array(count * 3);
  const data = new Float32Array(count * 3);
  const len = Math.hypot(0.85, -0.42, -0.157);
  const axis = [0.85 / len, -0.42 / len, -0.157 / len];
  let placed = 0, guard = 0;
  while (placed < count && guard < count * 30) {
    guard++;
    const y = 0.015 + random() * 0.985;
    const a = random() * TAU;
    const r = Math.sqrt(1 - y * y);
    const x = Math.sin(a) * r, z = -Math.cos(a) * r;
    const b = x * axis[0] + y * axis[1] + z * axis[2];
    const density = 0.30 + 0.70 * Math.exp(-b * b * 35.0);
    if (random() > density) continue;
    positions.set([x * 850, y * 850, z * 850], placed * 3);
    data.set([random(), random(), random()], placed * 3);
    placed++;
  }
  // 미리 섞어 두어야 저사양에서 앞부분만 그려도 전체에 고르게 남아요.
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  geometry.setAttribute("aData", new BufferAttribute(data, 3));
  geometry.setDrawRange(0, placed);
  const material = new ShaderMaterial({
    uniforms: uniforms(shared),
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: AdditiveBlending,
    vertexShader: `
      attribute vec3 aData;
      uniform float uTime, uPixel, uDawn, uCalm;
      varying float vAlpha;
      varying vec3 vColor;
      void main() {
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        float bright = pow(aData.x, 3.0);
        gl_PointSize = max(1.5, (1.0 + bright * 1.65) * uPixel);
        float twinkle = 1.0 - 0.12 * (1.0 - uCalm) * (0.5 + 0.5 * sin(uTime * (0.5 + aData.y) + aData.z * 40.0));
        vAlpha = (0.34 + 0.66 * pow(aData.x, 1.35)) * twinkle;
        vAlpha *= smoothstep(0.015, 0.16, position.y / 850.0);
        vAlpha *= mix(1.0, bright * 0.20, smoothstep(0.05, 0.9, uDawn));
        vAlpha *= 1.0 - smoothstep(0.19825, 0.62, uDawn);
        vColor = aData.z < 0.22 ? vec3(1.0, 0.91, 0.78) : aData.z < 0.52 ? vec3(0.76, 0.83, 1.0) : vec3(0.94, 0.94, 0.98);
      }`,
    fragmentShader: `
      uniform float uDim;
      varying float vAlpha;
      varying vec3 vColor;
      void main() {
        float r = length(gl_PointCoord - 0.5) * 2.0;
        float a = 1.0 - smoothstep(0.15, 1.0, r);
        gl_FragColor = vec4(vColor * a * vAlpha * uDim, 1.0);
      }`,
  });
  const points = new Points(geometry, material);
  points.name = "background-stars";
  points.frustumCulled = false;
  points.renderOrder = -9;
  return points;
}

export function createBackdrop(shared: Shared, mobile: boolean) {
  const group = new Group();
  const segments = mobile ? 720 : 960;
  const sky = new Mesh(new SphereGeometry(900, 32, 16), skyMaterial(shared));
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  const lake = new Mesh(new PlaneGeometry(2400, 2400).rotateX(-Math.PI / 2), lakeMaterial(shared));
  lake.frustumCulled = false;
  lake.renderOrder = -5;
  const layers = [
    { radius: 720, peak: 5.6, seed: 11, night: "#3B436B", day: "#C8B6D4", haze: 0.28, forest: false },
    { radius: 500, peak: 4.6, seed: 22, night: "#293052", day: "#AA9BC2", haze: 0.16, forest: false },
    { radius: 300, peak: 3.6, seed: 33, night: "#19203D", day: "#897BA9", haze: 0.08, forest: false },
    { radius: 120, peak: 2.4, seed: 44, night: "#0C1025", day: "#62577F", haze: 0.02, forest: true },
  ];
  const meshes: Mesh[] = [];
  layers.forEach((layer, index) => {
    const geometry = ridge(layer.radius, layer.peak, layer.seed, segments, layer.forest);
    const mesh = new Mesh(geometry, mountainMaterial(shared, layer.night, layer.day, layer.haze, false));
    mesh.frustumCulled = false;
    mesh.renderOrder = -8;
    meshes.push(mesh);
    group.add(mesh);
    if (index < 3) {
      const mirror = new Mesh(geometry, mountainMaterial(shared, layer.night, layer.day, layer.haze, true));
      mirror.scale.y = -1;
      mirror.frustumCulled = false;
      mirror.renderOrder = -6;
      mirror.userData.mirror = true;
      meshes.push(mirror);
      group.add(mirror);
    }
  });
  const stars = fieldStars(shared, mobile ? 6500 : 9000);
  group.add(sky, stars, lake);
  return { group, sky, lake, stars, meshes };
}

export const nightColor = new Color("#070C20");
