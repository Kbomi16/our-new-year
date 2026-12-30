import { AdditiveBlending, BufferAttribute, BufferGeometry, Group, Points, ShaderMaterial } from "three";
import { fireworkPlan, type FireworkBurst } from "../../lib/fireworks";
import { seeded } from "../../lib/random";
import type { Shared } from "./backdrop";

/**
 * 폭죽 하나를 입자 묶음으로 미리 만들어 두고, 시각에 따라 셰이더가 꼬리, 퍼짐, 떨어짐을 계산합니다.
 * 입자는 다시 쓰지 않고 한 번에 그립니다.
 */
export class Fireworks {
  readonly group = new Group();
  private points: Points;
  private mirror: Points;
  private bursts: FireworkBurst[] = [];
  private shared: Shared;
  private start = -1;

  constructor(shared: Shared, mobile: boolean) {
    this.shared = shared;
    this.mobile = mobile;
    this.points = new Points(new BufferGeometry(), this.material(false));
    this.mirror = new Points(this.points.geometry, this.material(true));
    this.points.frustumCulled = this.mirror.frustumCulled = false;
    this.points.renderOrder = 3;
    this.mirror.renderOrder = -3;
    this.group.add(this.mirror, this.points);
    this.points.visible = this.mirror.visible = false;
  }

  private mobile: boolean;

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
        varying float vKind;
        void main() {
          float t = uShow - aStart;
          vec3 world = position;
          float alpha = 0.0;
          float size = 2.4;
          if (aKind < 0.5) {
            float rise = clamp(t / 1.05, 0.0, 1.0);
            world.y = mix(-4.0, position.y, rise) - aSeed * 8.0 * rise;
            alpha = t > 0.0 && t < 1.05 ? (1.0 - aSeed * 0.7) * 0.95 : 0.0;
            size = 2.2;
          } else if (t >= 1.05) {
            float age = t - 1.05;
            float life = aLife;
            world += aVelocity * age * (1.0 - age * 0.1);
            world.y -= 3.6 * age * age;
            alpha = clamp(1.0 - age / life, 0.0, 1.0);
            alpha *= 0.7 + 0.3 * sin(age * 26.0 + aSeed * 40.0);
            size = 3.1 * (0.65 + 0.45 * alpha);
          }
          if (uMirror > 0.5) {
            world.y = -world.y;
            alpha *= 0.42;
          }
          vec4 view = viewMatrix * vec4(world, 1.0);
          gl_Position = projectionMatrix * view;
          gl_PointSize = size * uPixel * 1500.0 / max(-view.z, 1.0);
          vColor = color;
          vAlpha = alpha;
          vKind = aKind;
        }`,
      fragmentShader: `
        uniform float uDim;
        varying vec3 vColor;
        varying float vAlpha;
        varying float vKind;
        void main() {
          float r = length(gl_PointCoord - 0.5) * 2.0;
          float core = pow(max(1.0 - r, 0.0), 1.15);
          float halo = pow(max(1.0 - r, 0.0), 2.4) * (vKind < 0.5 ? 0.35 : 0.7);
          float a = (core + halo) * vAlpha;
          gl_FragColor = vec4(vColor * min(1.0, a * 1.7) * uDim, a);
        }`,
      vertexColors: true,
    });
  }

  /** 연출이 시작될 때 한 번 부릅니다. 보고 있는 방향에도 폭죽이 보이도록 여러 방향에 나눕니다. */
  begin(show: number, facing: number) {
    if (this.start === show) return;
    this.start = show;
    this.bursts = fireworkPlan(this.mobile, facing);
    this.build();
    this.points.visible = this.mirror.visible = true;
  }

  private build() {
    const total = this.bursts.reduce((sum, burst) => sum + burst.count + burst.trail, 0);
    const position = new Float32Array(total * 3), velocity = new Float32Array(total * 3), color = new Float32Array(total * 3);
    const start = new Float32Array(total), life = new Float32Array(total), kind = new Float32Array(total), seed = new Float32Array(total);
    let k = 0;
    for (const burst of this.bursts) {
      const random = seeded(burst.seed * 1e6);
      const r = 380;
      const cx = Math.cos(burst.altitude) * Math.sin(burst.azimuth) * r;
      const cy = Math.sin(burst.altitude) * r;
      const cz = -Math.cos(burst.altitude) * Math.cos(burst.azimuth) * r;
      for (let i = 0; i < burst.trail; i++, k++) {
        position.set([cx, cy, cz], k * 3);
        color.set([1, 0.86, 0.62], k * 3);
        start[k] = burst.at;
        kind[k] = 0;
        seed[k] = i / burst.trail;
      }
      for (let i = 0; i < burst.count; i++, k++) {
        const u = random() * 2 - 1, a = random() * Math.PI * 2, s = Math.sqrt(1 - u * u);
        const speed = 34 + random() * 28;
        position.set([cx, cy, cz], k * 3);
        velocity.set([Math.cos(a) * s * speed, u * speed, Math.sin(a) * s * speed], k * 3);
        const tint = random() > 0.82 ? [1, 0.97, 0.9] : burst.color;
        color.set(tint, k * 3);
        start[k] = burst.at;
        life[k] = 1.9 + random() * 1.3;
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
