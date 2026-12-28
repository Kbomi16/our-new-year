import {
  BackSide, BufferAttribute, BufferGeometry, Color, ConeGeometry, DoubleSide, Group, InstancedMesh, Matrix4, Mesh,
  PlaneGeometry, Points, ShaderMaterial, SphereGeometry, type IUniform,
} from "three";
import { seeded } from "../../lib/random";
import { noiseGlsl, raw, skyGlsl } from "./glsl";

export type Shared = Record<"uTime" | "uDawn" | "uSun" | "uDim" | "uPixel" | "uCalm", IUniform<number>>;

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
      uniform float uTime, uDawn, uSun;
      varying vec3 vDir;
      ${noiseGlsl}
      ${skyGlsl}
      void main() {
        vec3 d = normalize(vDir);
        vec3 color = skyColor(d, uDawn, uSun, uTime);
        // 넓은 그라데이션의 띠가 보이지 않게 아주 약한 잡음을 섞습니다.
        color += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
        gl_FragColor = vec4(color, 1.0);
      }`,
  });
}

/** 360도로 이어지는 산 능선입니다. 각도만으로 높이를 정해 이음새가 없습니다. */
function ridge(radius: number, base: number, height: number, seed: number) {
  const segments = 360;
  const random = seeded(seed);
  const phase = [random() * 6.28, random() * 6.28, random() * 6.28, random() * 6.28];
  const positions: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= segments; i++) {
    const a = i / segments * Math.PI * 2;
    const h = base + height * (0.5 + 0.28 * Math.sin(a * 3 + phase[0]) + 0.16 * Math.sin(a * 7 + phase[1])
      + 0.09 * Math.sin(a * 13 + phase[2]) + 0.05 * Math.sin(a * 29 + phase[3]));
    const x = Math.sin(a) * radius, z = -Math.cos(a) * radius;
    positions.push(x, h, z, x, -6, z);
    if (i < segments) {
      const k = i * 2;
      index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
  geometry.setIndex(index);
  return geometry;
}

function mountainMaterial(shared: Shared, night: string, day: string, haze: number) {
  return new ShaderMaterial({
    uniforms: { ...shared, uNight: { value: raw(night) }, uDay: { value: raw(day) }, uHaze: { value: haze } },
    side: DoubleSide,
    vertexShader: `
      varying float vY;
      varying vec3 vDir;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vY = world.y;
        vDir = world.xyz - cameraPosition;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `
      uniform float uDawn, uSun, uHaze, uDim;
      uniform vec3 uNight, uDay;
      varying float vY;
      varying vec3 vDir;
      ${noiseGlsl}
      ${skyGlsl}
      void main() {
        vec3 color = mix(uNight, uDay, uDawn);
        // 먼 산일수록 하늘빛에 묻힙니다.
        vec3 haze = skyColor(normalize(vec3(vDir.x, 0.02, vDir.z)), uDawn, uSun, 0.0);
        color = mix(color, haze, uHaze);
        gl_FragColor = vec4(color * uDim, 1.0);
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
        // 잔잔한 물결로 반사 방향을 흔듭니다.
        float ripple = (fbm(vec2(vWorld.x * 0.35, vWorld.z * 0.9 + uTime * 0.08)) - 0.5) * 0.06 * (1.0 - uCalm * 0.6);
        vec3 r = normalize(vec3(d.x + ripple, -d.y * 0.92, d.z));
        vec3 reflected = skyColor(r, uDawn, uSun, uTime);
        vec3 s = sunDirection(uSun);
        // 해돋이 때 햇빛이 호수에 길게 비칩니다.
        float path = pow(max(dot(normalize(vec3(d.x, 0.0, d.z)), vec3(s.x, 0.0, s.z)), 0.0), 60.0);
        float shimmer = 0.6 + 0.4 * noise(vec2(vWorld.x * 3.0, vWorld.z * 0.6 - uTime * 0.5));
        reflected += vec3(1.0, 0.82, 0.55) * path * shimmer * uDawn * 0.9;
        vec3 deep = mix(vec3(0.02, 0.03, 0.08), vec3(0.36, 0.3, 0.36), uDawn);
        float fresnel = 0.35 + 0.65 * pow(1.0 - max(-d.y, 0.0), 3.0);
        vec3 color = mix(deep, reflected, fresnel);
        color = mix(color, skyColor(normalize(vec3(d.x, 0.0, d.z)), uDawn, uSun, uTime), smoothstep(120.0, 380.0, dist));
        gl_FragColor = vec4(color * uDim, 1.0);
      }`,
  });
}

function lights(shared: Shared, count: number) {
  const random = seeded("lights");
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const a = random() * Math.PI * 2, r = 34 + random() * 10;
    positions.set([Math.sin(a) * r, 0.4 + random() * 1.2, -Math.cos(a) * r], i * 3);
    seeds[i] = random();
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  geometry.setAttribute("aSeed", new BufferAttribute(seeds, 1));
  const material = new ShaderMaterial({
    uniforms: uniforms(shared),
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute float aSeed;
      uniform float uPixel;
      varying float vSeed;
      void main() {
        vec4 view = viewMatrix * modelMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * view;
        gl_PointSize = 5.0 * uPixel * 40.0 / max(-view.z, 1.0);
        vSeed = aSeed;
      }`,
    fragmentShader: `
      uniform float uTime, uDawn, uDim;
      varying float vSeed;
      void main() {
        float r = length(gl_PointCoord - 0.5) * 2.0;
        float a = pow(max(1.0 - r, 0.0), 2.0) * (0.7 + 0.3 * sin(uTime * 1.3 + vSeed * 20.0));
        gl_FragColor = vec4(vec3(1.0, 0.78, 0.45) * uDim, a * (1.0 - uDawn * 0.7));
      }`,
  });
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  return points;
}

/** 가까운 산등성이의 작은 나무 실루엣입니다. */
function trees(shared: Shared) {
  const random = seeded("trees");
  const group = new Group();
  const material = new ShaderMaterial({
    uniforms: uniforms(shared),
    vertexShader: `
      void main() { gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform float uDawn, uDim;
      void main() { gl_FragColor = vec4(mix(vec3(0.01, 0.015, 0.035), vec3(0.12, 0.1, 0.16), uDawn) * uDim, 1.0); }`,
  });
  const geometry = new ConeGeometry(0.55, 2.4, 7).translate(0, 1.2, 0);
  const count = 70;
  const instanced = new InstancedMesh(geometry, material, count);
  const m = new Matrix4();
  for (let i = 0; i < count; i++) {
    const a = random() * Math.PI * 2, r = 54 + random() * 8, s = 0.55 + random() * 0.4;
    m.makeScale(s * 0.7, s * (1.3 + random() * 0.6), s * 0.7).setPosition(Math.sin(a) * r, 0.15, -Math.cos(a) * r);
    instanced.setMatrixAt(i, m);
  }
  instanced.frustumCulled = false;
  group.add(instanced);
  return group;
}

export function createBackdrop(shared: Shared, mobile: boolean) {
  const group = new Group();
  const sky = new Mesh(new SphereGeometry(900, 32, 16), skyMaterial(shared));
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  const lake = new Mesh(new PlaneGeometry(2400, 2400).rotateX(-Math.PI / 2), lakeMaterial(shared));
  lake.frustumCulled = false;
  lake.renderOrder = -5;
  const far = new Mesh(ridge(420, 4, 26, 1), mountainMaterial(shared, "#0a0f2a", "#8d86ad", 0.45));
  const mid = new Mesh(ridge(190, 1.5, 14, 2), mountainMaterial(shared, "#060919", "#5d5878", 0.22));
  const near = new Mesh(ridge(70, -1, 7, 3), mountainMaterial(shared, "#03050f", "#2c2940", 0.08));
  for (const mesh of [far, mid, near]) {
    mesh.frustumCulled = false;
    mesh.renderOrder = -8;
  }
  group.add(sky, far, mid, lake, near, trees(shared), lights(shared, mobile ? 26 : 40));
  return { group, sky, lake };
}

export const nightColor = new Color("#05081a");
