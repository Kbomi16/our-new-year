import { AdditiveBlending, BufferAttribute, BufferGeometry, Group, Points, ShaderMaterial } from "three";
import { seeded } from "../../lib/random";
import type { Shared } from "./backdrop";

const palette = [
  [1, 0.84, 0.5], [1, 0.84, 0.5], [1, 1, 0.96], [1, 1, 0.96], [0.62, 0.48, 1], [0.78, 0.6, 1],
];

type Burst = { at: number; azimuth: number; altitude: number; color: number[]; count: number; seed: number };

/**
 * 폭죽 하나를 입자 묶음으로 미리 만들어 두고, 시각에 따라 셰이더가 꼬리, 퍼짐, 떨어짐을 계산합니다.
 * 입자는 다시 쓰지 않고 한 번에 그립니다.
 */
export class Fireworks {
  readonly group = new Group();
  private points: Points;
  private mirror: Points;
  private bursts: Burst[] = [];
  private perBurst: number;
  private shared: Shared;
  private start = -1;

  constructor(shared: Shared, mobile: boolean) {
    this.shared = shared;
    this.perBurst = mobile ? 70 : 120;
    this.points = new Points(new BufferGeometry(), this.material(false));
    this.mirror = new Points(this.points.geometry, this.material(true));
    this.points.frustumCulled = this.mirror.frustumCulled = false;
    this.points.renderOrder = 3;
    this.mirror.renderOrder = -3;
    this.group.add(this.mirror, this.points);
    this.points.visible = this.mirror.visible = false;
  }

  private material(mirror: boolean) {
    return new ShaderMaterial({
      uniforms: { ...this.shared, uShow: { value: -1 }, uMirror: { value: mirror ? 1 : 0 } },
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: AdditiveBlending,
      vertexShader: `
        attribute vec3 aVelocity;
        attribute float aStart, aLife, aKind, aSeed;
        uniform float uShow, uPixel, uMirror;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          float t = uShow - aStart;
          vec3 world = position;
          float alpha = 0.0;
          float size = 3.0;
          if (aKind < 0.5) {
            // 올라가는 꼬리
            float rise = clamp(t / 1.1, 0.0, 1.0);
            world.y = mix(-2.0, position.y, rise) - aSeed * 6.0 * rise;
            alpha = t > 0.0 && t < 1.1 ? (1.0 - aSeed) * 0.8 : 0.0;
            size = 2.4;
          } else if (t >= 1.1) {
            float age = t - 1.1;
            float life = aLife;
            world += aVelocity * age * (1.0 - age * 0.12);
            world.y -= 4.2 * age * age;
            alpha = clamp(1.0 - age / life, 0.0, 1.0);
            alpha *= 0.75 + 0.25 * sin(age * 30.0 + aSeed * 40.0);
            size = 6.2 * (0.7 + 0.3 * alpha);
          }
          if (uMirror > 0.5) {
            world.y = -world.y;
            alpha *= 0.35;
          }
          vec4 view = viewMatrix * vec4(world, 1.0);
          gl_Position = projectionMatrix * view;
          gl_PointSize = size * uPixel * 1500.0 / max(-view.z, 1.0);
          vColor = color;
          vAlpha = alpha;
        }`,
      fragmentShader: `
        uniform float uDim;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          float r = length(gl_PointCoord - 0.5) * 2.0;
          float a = pow(max(1.0 - r, 0.0), 1.35) * vAlpha;
          gl_FragColor = vec4(vColor * min(1.0, a * 1.4) * uDim, a);
        }`,
      vertexColors: true,
    });
  }

  /** 연출이 시작될 때 한 번 부릅니다. 보고 있는 방향에도 폭죽이 보이도록 여러 방향에 나눕니다. */
  begin(show: number, facing: number) {
    if (this.start === show) return;
    this.start = show;
    const random = seeded(`fireworks-${Math.round(facing * 10)}`);
    this.bursts = [];
    for (let i = 0; i < 26; i++) {
      const near = i % 3 !== 2;
      this.bursts.push({
        at: 0.2 + i * 0.36 + random() * 0.2,
        azimuth: near ? facing + (random() - 0.5) * 1.3 : random() * Math.PI * 2,
        altitude: 0.32 + random() * 0.42,
        color: palette[Math.floor(random() * palette.length)],
        count: this.perBurst,
        seed: random(),
      });
    }
    this.build();
    this.points.visible = this.mirror.visible = true;
  }

  private build() {
    const total = this.bursts.reduce((sum, burst) => sum + burst.count + 14, 0);
    const position = new Float32Array(total * 3), velocity = new Float32Array(total * 3), color = new Float32Array(total * 3);
    const start = new Float32Array(total), life = new Float32Array(total), kind = new Float32Array(total), seed = new Float32Array(total);
    let k = 0;
    for (const burst of this.bursts) {
      const random = seeded(burst.seed * 1e6);
      const r = 380;
      const cx = Math.cos(burst.altitude) * Math.sin(burst.azimuth) * r;
      const cy = Math.sin(burst.altitude) * r;
      const cz = -Math.cos(burst.altitude) * Math.cos(burst.azimuth) * r;
      for (let i = 0; i < 14; i++, k++) {
        position.set([cx, cy, cz], k * 3);
        color.set([1, 0.85, 0.6], k * 3);
        start[k] = burst.at;
        kind[k] = 0;
        seed[k] = i / 14;
      }
      for (let i = 0; i < burst.count; i++, k++) {
        const u = random() * 2 - 1, a = random() * Math.PI * 2, s = Math.sqrt(1 - u * u);
        const speed = 26 + random() * 22;
        position.set([cx, cy, cz], k * 3);
        velocity.set([Math.cos(a) * s * speed, u * speed, Math.sin(a) * s * speed], k * 3);
        color.set(burst.color, k * 3);
        start[k] = burst.at;
        life[k] = 1.6 + random() * 1.1;
        kind[k] = 1;
        seed[k] = random();
      }
    }
    const g = this.points.geometry;
    g.setAttribute("position", new BufferAttribute(position, 3));
    g.setAttribute("aVelocity", new BufferAttribute(velocity, 3));
    g.setAttribute("color", new BufferAttribute(color, 3));
    g.setAttribute("aStart", new BufferAttribute(start, 1));
    g.setAttribute("aLife", new BufferAttribute(life, 1));
    g.setAttribute("aKind", new BufferAttribute(kind, 1));
    g.setAttribute("aSeed", new BufferAttribute(seed, 1));
    g.setDrawRange(0, total);
  }

  /** 연출 시각을 넘기면 그리고, null이면 숨깁니다. */
  update(show: number | null) {
    for (const points of [this.points, this.mirror]) {
      (points.material as ShaderMaterial).uniforms.uShow.value = show ?? -1;
    }
    if (show === null) {
      this.points.visible = this.mirror.visible = false;
      this.start = -1;
    }
  }

  dispose() {
    this.points.geometry.dispose();
    (this.points.material as ShaderMaterial).dispose();
    (this.mirror.material as ShaderMaterial).dispose();
  }
}
