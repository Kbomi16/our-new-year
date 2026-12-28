import {
  BufferAttribute, BufferGeometry, Group, NormalBlending, Points, ShaderMaterial, Vector3, type IUniform,
} from "three";
import { seeded } from "../../lib/random";
import type { Shared } from "./backdrop";
import { raw } from "./glsl";

const dot = `
  float r = length(gl_PointCoord - 0.5) * 2.0;
  float light = pow(max(1.0 - r, 0.0), 1.8) + 0.9 * (1.0 - smoothstep(0.12, 0.38, r));`;

function points(geometry: BufferGeometry, uniforms: Record<string, IUniform>, vertexShader: string, tint: string, renderOrder: number) {
  const mesh = new Points(geometry, new ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader: `
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        if (vAlpha < 0.004) discard;
        ${dot}
        // 더하기만 하면 보라 하늘 위에서 분홍으로 떠서, 뒤를 조금 가리며 더해 금빛을 지킵니다.
        float alpha = min(light * vAlpha, 1.0);
        gl_FragColor = vec4(${tint} * light * vAlpha, alpha * 0.8);
      }`,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    premultipliedAlpha: true,
    blending: NormalBlending,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = renderOrder;
  return mesh;
}

function attributes(entries: Record<string, [number[] | Float32Array, number]>) {
  const geometry = new BufferGeometry();
  for (const [name, [data, size]] of Object.entries(entries)) {
    geometry.setAttribute(name, new BufferAttribute(new Float32Array(data), size));
  }
  return geometry;
}

/** 떠오르는 풍등이 남기는 금빛 입자입니다. 정해진 개수를 돌려 씁니다. */
export class Trail {
  readonly mesh: Points;
  private next = 0;
  private debt = 0;
  private shared: Shared;
  private static size = 480;

  constructor(shared: Shared) {
    this.shared = shared;
    const { size } = Trail;
    this.mesh = points(attributes({
      position: [new Float32Array(size * 3), 3],
      aDrift: [new Float32Array(size * 3), 3],
      aBirth: [new Float32Array(size).fill(-100), 1],
    }), shared, `
      attribute vec3 aDrift;
      attribute float aBirth;
      uniform float uTime, uPixel;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        float age = (uTime - aBirth) / 2.6;
        vec3 p = position + aDrift * age - vec3(0.0, age * age * 1.3, 0.0);
        vec4 view = viewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * view;
        vAlpha = age < 0.0 || age > 1.0 ? 0.0 : (1.0 - age) * (0.65 + 0.35 * sin(uTime * 14.0 + aBirth * 90.0));
        vColor = mix(vec3(1.0, 0.92, 0.66), vec3(1.0, 0.58, 0.24), age);
        gl_PointSize = clamp(150.0 / -view.z, 3.5, 16.0) * uPixel * (1.0 - age * 0.5);
      }`, "vColor", 6);
  }

  emit(at: Vector3, seconds: number) {
    this.debt += seconds * 46;
    const { position, aDrift, aBirth } = this.mesh.geometry.attributes as Record<string, BufferAttribute>;
    while (this.debt >= 1) {
      this.debt -= 1;
      const i = this.next;
      this.next = (i + 1) % Trail.size;
      const spread = () => Math.random() * 2 - 1;
      position.setXYZ(i, at.x + spread() * 0.5, Math.max(0.05, at.y - 1.2 + spread() * 0.2), at.z + spread() * 0.5);
      aDrift.setXYZ(i, spread() * 0.7, -0.2 - Math.random() * 0.6, spread() * 0.7);
      aBirth.setX(i, this.shared.uTime.value - Math.random() * seconds);
      position.needsUpdate = aDrift.needsUpdate = aBirth.needsUpdate = true;
    }
  }
}

/** 전체 타임라인 기준으로 불꽃이 터지는 시각과 자리입니다. x는 화면 너비에 맞춰 늘립니다. */
const bursts: [at: number, x: number, y: number, color: string][] = [
  [0.1, 0, 21, "#ffd37a"], [0.6, -0.62, 15, "#ff9fb0"], [1.0, 0.66, 18, "#ffe9c0"],
  [1.5, -0.2, 26, "#c9a6ff"], [1.95, 0.4, 13, "#ffb35c"], [2.4, -0.75, 22, "#ffe08a"],
  [2.85, 0.12, 17, "#ff9fb0"], [3.3, 0.78, 25, "#ffd37a"], [3.8, -0.42, 19, "#ffe9c0"],
];

class Fireworks {
  readonly group = new Group();
  readonly uniforms: Record<string, IUniform>;

  constructor(shared: Shared, mobile: boolean, calm: boolean) {
    const random = seeded("fireworks");
    const sparks = mobile ? 90 : 150;
    const lags = mobile ? [0, 0.07] : [0, 0.05, 0.1];
    const shown = calm ? bursts.slice(0, 3) : bursts;
    const position: number[] = [], burst: number[] = [], color: number[] = [], seed: number[] = [];
    for (const [at, x, y, hex] of shown) {
      const tone = raw(hex);
      for (let i = 0; i < sparks; i++) {
        const u = random() * 2 - 1, a = random() * Math.PI * 2, f = Math.sqrt(1 - u * u);
        const speed = 7.6 + random() * 3.4;
        const own = random();
        for (const lag of lags) {
          position.push(Math.cos(a) * f * speed, u * speed, Math.sin(a) * f * speed);
          burst.push(x, y, at);
          color.push(tone.r, tone.g, tone.b);
          seed.push(own, lag);
        }
      }
    }
    const geometry = attributes({ position: [position, 3], aBurst: [burst, 3], aColor: [color, 3], aSeed: [seed, 2] });
    this.uniforms = { ...shared, uShow: { value: -1 }, uSpread: { value: 10 }, uForce: { value: calm ? 0.35 : 1 } };
    const shader = (mirror: boolean) => `
      attribute vec3 aBurst, aColor;
      attribute vec2 aSeed;
      uniform float uShow, uSpread, uPixel, uForce, uTime;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        float age = uShow - aBurst.z - aSeed.y;
        float life = 1.9 + aSeed.x * 0.7;
        float k = clamp(age / life, 0.0, 1.0);
        vec3 p = vec3(aBurst.x * uSpread, aBurst.y, -40.0) + position * (1.0 - exp(-max(age, 0.0) * 2.1)) * 0.95;
        p.y -= max(age, 0.0) * max(age, 0.0) * 0.55;
        ${mirror ? "p.y = -p.y; p.x += sin(p.y * 1.4 + uTime * 2.0) * 0.35;" : ""}
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        float twinkle = 0.7 + 0.3 * sin(age * 26.0 + aSeed.x * 60.0);
        vAlpha = age < 0.0 || k >= 1.0 ? 0.0 : pow(1.0 - k, 1.4) * mix(1.0, twinkle, k) * uForce
          * (1.0 - aSeed.y * 7.0)${mirror ? " * 0.45" : ""};
        vColor = mix(vec3(1.0, 0.95, 0.8), aColor, smoothstep(0.0, 0.22, k));
        gl_PointSize = (12.0 - 6.0 * k) * uPixel;
      }`;
    this.group.add(
      points(geometry, this.uniforms, shader(true), "vColor * vec3(1.0, 0.7, 0.7)", 3),
      points(geometry, this.uniforms, shader(false), "vColor", 4),
    );
    this.group.visible = false;
  }

  /** 터지는 순간 하늘과 호수가 함께 밝아지는 정도입니다. */
  flash(t: number) {
    return bursts.reduce((sum, [at]) => sum + (t > at ? Math.exp(-(t - at) * 4.5) : 0), 0) * 0.5 * this.uniforms.uForce.value;
  }
}

/** 캔버스에 쓴 2027의 픽셀을 읽어 입자가 모일 자리를 만듭니다. x는 -0.5에서 0.5입니다. */
function digits(count: number) {
  const canvas = document.createElement("canvas");
  canvas.width = 480;
  canvas.height = 180;
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  context.font = "800 176px 'Pretendard Variable', Pretendard, 'Apple SD Gothic Neo', Arial, sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillStyle = "#fff";
  context.fillText("2027", 240, 94, 470);
  const { data } = context.getImageData(0, 0, 480, 180);
  const inside: [number, number][] = [];
  let left = 480, right = 0;
  for (let y = 0; y < 180; y += 2) {
    for (let x = 0; x < 480; x += 2) {
      if (data[(y * 480 + x) * 4 + 3] < 140) continue;
      inside.push([x, y]);
      left = Math.min(left, x);
      right = Math.max(right, x);
    }
  }
  const random = seeded("2027");
  const span = Math.max(1, right - left), middle = (left + right) / 2;
  const targets = new Float32Array(count * 2);
  for (let i = 0; i < count && inside.length; i++) {
    // 고르게 훑으면서 조금씩 흔들어 빈틈과 뭉침을 줄입니다.
    const [x, y] = inside[Math.floor(((i + random()) / count) * inside.length) % inside.length];
    targets[i * 2] = (x + random() * 2 - middle) / span;
    targets[i * 2 + 1] = (90 - y - random() * 2) / span;
  }
  return targets;
}

class Digits {
  readonly mesh: Points;
  readonly uniforms: Record<string, IUniform>;
  readonly count: number;

  constructor(shared: Shared, mobile: boolean, calm: boolean) {
    this.count = mobile ? 2100 : 3600;
    const random = seeded("sparks");
    const drift: number[] = [], seed: number[] = [];
    for (let i = 0; i < this.count; i++) {
      drift.push(random() * 2 - 1, random() * 2 - 1, random() * 2 - 1);
      seed.push(random());
    }
    const geometry = attributes({
      position: [new Float32Array(this.count * 3), 3],
      aTarget: [new Float32Array(this.count * 2), 2],
      aDrift: [drift, 3],
      aSeed: [seed, 1],
    });
    this.uniforms = {
      ...shared,
      uShow: { value: 0 }, uGather: { value: 0 }, uDissolve: { value: 0 },
      uCalm: { value: calm ? 1 : 0 }, uWide: { value: 8 }, uCenter: { value: new Vector3() },
    };
    this.mesh = points(geometry, this.uniforms, `
      attribute vec2 aTarget;
      attribute vec3 aDrift;
      attribute float aSeed;
      uniform float uShow, uGather, uDissolve, uCalm, uWide, uPixel, uTime;
      uniform vec3 uCenter;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        float spread = 1.0 - exp(-uShow * 0.9);
        vec3 loose = position + aDrift * vec3(5.0, 3.4, 4.0) * spread + vec3(0.0, uShow * (0.8 + aSeed * 1.8), 0.0);
        vec3 goal = uCenter + vec3(aTarget * uWide, aDrift.z * 0.12);
        goal.xy += vec2(sin(uTime * 2.0 + aSeed * 60.0), cos(uTime * 1.7 + aSeed * 90.0)) * uWide * 0.0022;
        float gather = clamp(uGather * 1.35 - aSeed * 0.35, 0.0, 1.0);
        gather = gather * gather * (3.0 - 2.0 * gather);
        vec3 p = mix(loose, goal, mix(gather, 1.0, uCalm));
        p += (aDrift * vec3(5.0, 3.0, 3.0) + vec3(0.0, 1.8, 0.0)) * uDissolve * uDissolve * (1.0 - uCalm);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        float twinkle = 0.78 + 0.22 * sin(uTime * (5.0 + aSeed * 6.0) + aSeed * 70.0);
        float scattered = smoothstep(0.0, 0.25, uShow) * (0.35 + 0.5 * step(0.45, aSeed));
        vAlpha = mix(scattered * (1.0 - uCalm), 0.8, mix(gather, uGather, uCalm)) * twinkle * (1.0 - uDissolve);
        vColor = mix(vec3(1.0, 0.68, 0.24), vec3(1.0, 0.88, 0.5), aSeed);
        gl_PointSize = (5.0 + 3.8 * aSeed) * uPixel;
      }`, "vColor", 7);
    this.mesh.visible = false;
  }

  begin(origins: Vector3[], halfWidth: number) {
    const random = seeded("origins");
    const { position, aTarget } = this.mesh.geometry.attributes as Record<string, BufferAttribute>;
    const visible = origins.filter(({ x, z }) => z < 0 && Math.hypot(x, z) < 60);
    for (let i = 0; i < this.count; i++) {
      const at = visible.length && i % 3 ? visible[i % visible.length] : null;
      // 풍등이 하나도 없어도 호수 위에서 불빛이 피어오릅니다.
      if (at) position.setXYZ(i, at.x, at.y - 0.8, at.z);
      else position.setXYZ(i, (random() * 2 - 1) * halfWidth * 1.3, random() * 2, -14 - random() * 16);
    }
    aTarget.array.set(digits(this.count));
    position.needsUpdate = aTarget.needsUpdate = true;
  }
}

export class NewYear {
  readonly group = new Group();
  private fireworks: Fireworks;
  private digits: Digits;

  constructor(shared: Shared, mobile: boolean, calm: boolean) {
    this.fireworks = new Fireworks(shared, mobile, calm);
    this.digits = new Digits(shared, mobile, calm);
    this.group.add(this.fireworks.group, this.digits.mesh);
  }

  begin(origins: Vector3[], halfWidth: number) {
    this.digits.begin(origins, halfWidth);
  }

  /** 2027이 놓일 자리와 너비를 화면 비율에 맞춥니다. */
  fit(center: Vector3, wide: number, spread: number) {
    this.digits.uniforms.uCenter.value.copy(center);
    this.digits.uniforms.uWide.value = wide;
    this.fireworks.uniforms.uSpread.value = spread;
  }

  /** t가 null이면 숨깁니다. 불꽃이 하늘을 밝히는 정도를 돌려줍니다. */
  update(t: number | null, gather: number, dissolve: number) {
    this.fireworks.group.visible = t !== null && t < 7;
    this.digits.mesh.visible = t !== null && dissolve < 1;
    if (t === null) return 0;
    this.fireworks.uniforms.uShow.value = t;
    this.digits.uniforms.uShow.value = t;
    this.digits.uniforms.uGather.value = gather;
    this.digits.uniforms.uDissolve.value = dissolve;
    return this.fireworks.flash(t);
  }
}
