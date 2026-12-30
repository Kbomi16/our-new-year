import {
  BufferAttribute, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, Matrix4,
  CustomBlending, OneFactor, OneMinusSrcAlphaFactor, MeshBasicMaterial, PlaneGeometry, ShaderMaterial, Vector3, type Camera, type PerspectiveCamera,
} from "three";
import { sparkleLevel, sparkleScale } from "../../lib/engage";
import { displayPoint, displayStar, type Tint, type Wish } from "../../lib/wishes";
import type { Shared } from "./backdrop";

const dome = 600;
/** 다른 사람의 새 별도 짧게 떠오르게 하려면 true로 바꿉니다. 한 번에 12개를 넘으면 적용하지 않습니다. */
export const riseOthers = false;
const tints: Record<Tint, [number, number, number]> = {
  white: [1, 1, 1],
  warm: [1, 0.9, 0.74],
  blue: [0.78, 0.86, 1],
};
const glowTint: [number, number, number] = [0.608, 0.522, 1];

function easeInOutCubic(t: number) {
  return t < 0.5 ? 4 * t * t * t : 1 - ((-2 * t + 2) ** 3) / 2;
}

function material(shared: Shared, mirror: boolean) {
  return new ShaderMaterial({
    uniforms: { ...shared, uSpot: { value: -1 }, uFlash: { value: -1 }, uFlashStart: { value: -1 } },
    transparent: true,
    depthWrite: false,
    depthTest: true,
    vertexShader: `
      attribute float aSize, aBright, aSeed, aBorn, aGlow, aRiseStart, aRiseDuration, aSparkle;
      uniform float uTime, uPixel, uSpot, uFlash, uFlashStart, uCalm, uDawn;
      varying vec3 vTint;
      varying float vSelected;
      varying float vBright, vSeed, vGlow, vFade, vSparkle;
      varying vec2 vUv;
      float easeInOutCubic(float t) {
        return t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(-2.0 * t + 2.0, 3.0) / 2.0;
      }
      vec3 skyAt(float azimuth, float altitude) {
        float a = radians(azimuth);
        float h = radians(altitude);
        return vec3(cos(h) * sin(a), sin(h), -cos(h) * cos(a)) * 600.0;
      }
      void main() {
        vUv = uv;
        vec3 center = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        float born = aBorn < 0.0 ? 1.0 : smoothstep(0.0, 1.6, uTime - aBorn);
        float pulse = 0.0;
        // 떠오르는 별은 지평선 근처에서 자기 자리로 올라갑니다. 호수 반사는 이 위치의 y만 뒤집습니다.
        if (aRiseStart >= 0.0 && aRiseDuration > 0.0) {
          born = 1.0;
          float elapsed = uTime - aRiseStart;
          float travel = clamp(elapsed / 1.5, 0.0, 1.0);
          float eased = easeInOutCubic(travel);
          float sway = sin(elapsed * 6.0) * 0.35 * (1.0 - eased);
          float azimuth = degrees(atan(center.x, -center.z));
          float altitude = degrees(asin(clamp(center.y / 600.0, -1.0, 1.0)));
          center = normalize(skyAt(azimuth + sway, mix(2.0, altitude, eased))) * 600.0;
          if (elapsed > 1.5 && elapsed < aRiseDuration) {
            pulse = sin((elapsed - 1.5) / max(0.001, aRiseDuration - 1.5) * 3.14159265);
          }
        }
        vec4 view = viewMatrix * vec4(center, 1.0);
        // 새로 뜬 별은 작게 시작해 은은하게 밝아집니다.
        float flash = 0.0;
        if (uCalm < 0.5 && uFlash >= 0.0 && abs(float(gl_InstanceID) - uFlash) < 0.1) {
          float lived = uTime - uFlashStart;
          if (lived >= 0.0 && lived < 0.32) {
            flash = sin(lived / 0.32 * 3.14159265);
          }
        }
        float spot = (uSpot >= 0.0 && abs(float(gl_InstanceID) - uSpot) < 0.1) ? 1.0 : 0.0;
        float size = aSize * (1.0 + aGlow * 0.45) * mix(0.3, 1.0, born) * (1.0 + pulse * 0.55) * (1.0 + flash * 0.8) * (1.0 + spot * 0.35);
        size = min(size, flash > 0.0 ? 6.8 : 4.2);
        float nightSize = (1.00 + aSize * 0.62) * (1.0 + aGlow * 0.25) * mix(0.3, 1.0, born) * (1.0 + pulse * 0.55) * (1.0 + flash * 0.8) * (1.0 + spot * 0.35);
        nightSize = min(nightSize, flash > 0.0 ? 3.6 : 2.8);
        size = mix(nightSize, size, smoothstep(0.19825, 0.70, uDawn));
        ${mirror ? "// 호수에 비친 별은 수면 아래로 뒤집어 그립니다.\n        center.y = -center.y;\n        view = viewMatrix * vec4(center, 1.0);" : ""}
        view.xy += position.xy * size * ${mirror ? "vec2(7.0, 16.0)" : "9.0"};
        gl_Position = projectionMatrix * view;
        vTint = mix(instanceColor, vec3(${glowTint.join(", ")}), aGlow);
        vTint = mix(mix(instanceColor, vec3(0.75, 0.68, 1.0), aGlow), vTint, smoothstep(0.19825, 0.70, uDawn));
        vSelected = max(spot, aGlow);
        vBright = min(1.0, aBright * born * (1.0 + pulse * 0.45) * (1.0 + flash * 0.85) * (1.0 + spot * 0.4));
        vSeed = aSeed;
        vGlow = max(aGlow, max(flash, spot));
        vSparkle = max(aSparkle, flash);
        vFade = ${mirror ? "0.22" : "1.0"};
      }`,
    fragmentShader: `
      uniform float uTime, uDawn, uDim, uCalm;
      varying vec3 vTint;
      varying float vBright, vSeed, vGlow, vFade, vSparkle, vSelected;
      varying vec2 vUv;
      void main() {
        vec2 q = vUv * 2.0 - 1.0;
        float r = length(q);
        float twinkle = 1.0 - 0.16 * (1.0 - uCalm) * (0.5 + 0.5 * sin(uTime * (0.7 + fract(vSeed) * 1.1) + vSeed * 50.0));
        float core = 1.0 - smoothstep(0.12, 0.29, r);
        float halo = exp(-r * r * 9.0) * (0.25 + 0.12 * vSparkle);
        float ring = (1.0 - smoothstep(0.025, 0.065, abs(r - 0.68))) * vSelected;
        vec3 col = vTint * (core + halo) + vec3(0.61, 0.52, 1.0) * ring * 0.9;
        float light = (0.52 + 0.48 * vBright) * twinkle * (1.0 + 0.35 * vSelected);
        float alpha = clamp(core + halo + ring * 0.85, 0.0, 1.0);
        float fade = mix(1.0, 0.70, uDawn) * vFade * uDim * light;
        vec4 night = vec4(min(col * fade, vec3(1.0)), min(alpha * fade, 1.0) * uDawn * 0.65);
        float morning = smoothstep(0.19825, 0.70, uDawn);
        if (morning <= 0.0) {
          gl_FragColor = night;
          return;
        }
        float dayTwinkle = 1.0 - (0.28 - uCalm * 0.18) * (0.5 + 0.5 * sin(uTime * (1.2 + fract(vSeed) * 2.4) + vSeed * 50.0));
        float dayCore = smoothstep(0.28, 0.0, r);
        float dayHalo = pow(max(1.0 - r, 0.0), 3.4) * (0.28 + vSparkle * 0.35);
        float dayRing = smoothstep(0.08, 0.0, abs(r - 0.62)) * step(0.45, vGlow);
        float dayLight = min(1.0, dayCore + dayHalo) * (0.35 + 0.65 * vBright) * dayTwinkle;
        dayLight = max(dayLight, dayRing * 0.85);
        dayLight *= mix(1.0, 0.70, uDawn);
        vec4 day = vec4(mix(vTint, vec3(0.608, 0.522, 1.0), dayRing) * dayLight * vFade * uDim, 0.0);
        gl_FragColor = mix(night, day, morning);
      }`,
    blending: CustomBlending,
    blendSrc: OneFactor,
    blendDst: OneMinusSrcAlphaFactor,
  });
}

type Item = {
  wish: Wish; born: number; glow: number; index: number;
  riseStart: number; riseDuration: number; risen: boolean;
  sparkleSeen: number;
};

export class StarField {
  readonly group = new Group();
  private items: Item[] = [];
  private byId = new Map<number, Item>();
  private mesh: InstancedMesh;
  private mirror: InstancedMesh;
  private picker: InstancedMesh;
  private capacity = 256;
  private focus: number | null = null;
  private shared: Shared;
  private pending = new Map<number, number>();
  private spot = -1;
  private spotId: number | null = null;
  private flashIndex = -1;
  private flashStart = -1;
  private primed = false;

  constructor(shared: Shared) {
    this.shared = shared;
    this.mesh = this.make(material(shared, false));
    this.mirror = this.make(material(shared, true));
    this.mirror.renderOrder = -4;
    this.mesh.renderOrder = 2;
    this.picker = new InstancedMesh(new PlaneGeometry(1, 1), new MeshBasicMaterial(), this.capacity);
    this.group.add(this.mirror, this.mesh);
  }

  private make(mat: ShaderMaterial) {
    const geometry = new PlaneGeometry(1, 1);
    for (const name of ["aSize", "aBright", "aSeed", "aBorn", "aGlow", "aRiseStart", "aRiseDuration", "aSparkle"]) {
      geometry.setAttribute(name, new InstancedBufferAttribute(new Float32Array(this.capacity), 1).setUsage(DynamicDrawUsage));
    }
    const mesh = new InstancedMesh(geometry, mat, this.capacity);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(this.capacity * 3), 3);
    mesh.frustumCulled = false;
    mesh.count = 0;
    return mesh;
  }

  get count() {
    return this.items.length;
  }

  private place(item: Item, live: boolean) {
    const shown = displayStar(item.wish);
    if (!live || item.riseStart < 0 || item.riseDuration <= 0) return displayPoint(item.wish, dome);
    const elapsed = this.shared.uTime.value - item.riseStart;
    if (elapsed >= item.riseDuration) return displayPoint(item.wish, dome);
    const travel = Math.min(1, Math.max(0, elapsed / 1.5));
    const eased = easeInOutCubic(travel);
    const sway = Math.sin(elapsed * 6) * 0.35 * (1 - eased);
    const altitude = 2 + (shown.altitude - 2) * eased;
    return displayPoint({ azimuth: shown.azimuth + sway, altitude }, dome);
  }

  position(id: number, out = new Vector3(), live = true) {
    const item = this.byId.get(id);
    if (!item) return null;
    const p = this.place(item, live);
    return out.set(p.x, p.y, p.z);
  }

  setFocus(id: number | null) {
    this.focus = id;
  }

  spotlight(id: number | null) {
    this.spotId = id;
    const item = id === null ? undefined : this.byId.get(id);
    this.spot = item ? item.index : -1;
    this.syncUniforms();
  }

  flash(id: number) {
    const item = this.byId.get(id);
    if (!item) return;
    this.flashIndex = item.index;
    this.flashStart = this.shared.uTime.value;
    this.syncUniforms();
  }

  indexOf(id: number) {
    return this.byId.get(id)?.index ?? -1;
  }

  private syncUniforms() {
    for (const mesh of [this.mesh, this.mirror]) {
      const uniforms = (mesh.material as ShaderMaterial).uniforms;
      uniforms.uSpot.value = this.spot;
      uniforms.uFlash.value = this.flashIndex;
      uniforms.uFlashStart.value = this.flashStart;
    }
  }

  /** 같은 별은 한 번만 떠오릅니다. 아직 없으면 다음 sync에서 시작합니다. */
  rise(id: number, duration = 1.8) {
    const item = this.byId.get(id);
    if (!item) {
      if (!this.pending.has(id)) this.pending.set(id, duration);
      return;
    }
    if (item.risen) return;
    item.risen = true;
    item.riseStart = this.shared.uTime.value;
    item.riseDuration = duration;
    item.born = -1;
    this.pending.delete(id);
    this.write();
  }

  /** 소원 하나를 별 하나로 맞춥니다. animate가 false면 처음부터 밝게 보여 줍니다. */
  sync(wishes: Wish[], animate: boolean) {
    const alive = new Set(wishes.map(wish => wish.id));
    for (const id of this.byId.keys()) if (!alive.has(id)) this.byId.delete(id);
    const fresh = wishes.filter(wish => !this.byId.has(wish.id));
    const appear = animate && fresh.length <= 12;
    for (const wish of fresh) {
      this.byId.set(wish.id, {
        wish, born: appear ? this.shared.uTime.value : -1, glow: 0, index: 0,
        riseStart: -1, riseDuration: 0, risen: false, sparkleSeen: wish.sparkleCount ?? 0,
      });
    }
    this.items = wishes.map((wish, index) => {
      const item = this.byId.get(wish.id)!;
      const before = item.sparkleSeen;
      item.wish = wish;
      item.index = index;
      if (this.primed && (wish.sparkleCount ?? 0) > before) this.flash(wish.id);
      item.sparkleSeen = wish.sparkleCount ?? 0;
      return item;
    });
    this.primed = true;
    if (this.spotId !== null) this.spotlight(this.spotId);
    if (this.spot >= this.items.length) this.spot = -1;
    if (this.flashIndex >= this.items.length) this.flashIndex = -1;
    if (this.items.length > this.capacity) this.grow(Math.ceil(this.items.length * 1.5));
    if (riseOthers && appear) {
      for (const wish of fresh) this.rise(wish.id, 0.8);
    }
    for (const [id, duration] of this.pending) {
      if (this.byId.has(id)) this.rise(id, duration);
    }
    this.write();
  }

  private grow(capacity: number) {
    const old = [this.mesh, this.mirror];
    this.capacity = capacity;
    this.mesh = this.make(this.mesh.material as ShaderMaterial);
    this.mirror = this.make(this.mirror.material as ShaderMaterial);
    this.mirror.renderOrder = -4;
    this.mesh.renderOrder = 2;
    this.group.remove(...old);
    for (const mesh of old) {
      mesh.geometry.dispose();
      mesh.dispose();
    }
    this.picker.dispose();
    this.picker = new InstancedMesh(new PlaneGeometry(1, 1), new MeshBasicMaterial(), capacity);
    this.group.add(this.mirror, this.mesh);
  }

  private write() {
    const matrix = new Matrix4();
    this.items.forEach((item, i) => {
      const p = displayPoint(item.wish, dome);
      matrix.makeTranslation(p.x, p.y, p.z);
      const tint = tints[item.wish.tint] ?? tints.white;
      const count = item.wish.sparkleCount ?? 0;
      const level = sparkleLevel(count);
      const size = item.wish.size * sparkleScale(count);
      const bright = Math.min(1, item.wish.brightness + (1 - item.wish.brightness) * level);
      for (const mesh of [this.mesh, this.mirror]) {
        mesh.setMatrixAt(i, matrix);
        mesh.instanceColor!.setXYZ(i, ...tint);
        const g = mesh.geometry.attributes as Record<string, BufferAttribute>;
        g.aSize.setX(i, size);
        g.aBright.setX(i, bright);
        g.aSeed.setX(i, (item.wish.twinkleSeed % 1000) / 1000);
        g.aBorn.setX(i, item.born);
        g.aGlow.setX(i, item.glow);
        g.aRiseStart.setX(i, item.riseStart);
        g.aRiseDuration.setX(i, item.riseDuration);
        g.aSparkle.setX(i, level);
      }
    });
    for (const mesh of [this.mesh, this.mirror]) {
      mesh.count = this.items.length;
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor!.needsUpdate = true;
      for (const name of ["aSize", "aBright", "aSeed", "aBorn", "aGlow", "aRiseStart", "aRiseDuration", "aSparkle"]) {
        mesh.geometry.attributes[name].needsUpdate = true;
      }
    }
  }

  private facing = { x: 0, y: 0, z: 0, w: 1 };
  private rising = false;

  update(dt: number, camera: Camera) {
    const ease = 1 - Math.exp(-dt * 6);
    let changed = false;
    let rising = false;
    for (const item of this.items) {
      const target = item.wish.id === this.focus ? 1 : 0;
      if (Math.abs(item.glow - target) > 0.002) {
        item.glow += (target - item.glow) * ease;
        changed = true;
      }
      if (item.riseStart >= 0 && this.shared.uTime.value - item.riseStart < item.riseDuration) rising = true;
      if (item.riseStart >= 0 && this.shared.uTime.value - item.riseStart >= item.riseDuration) {
        item.riseStart = -1;
        item.riseDuration = 0;
        changed = true;
      }
    }
    const q = camera.quaternion;
    const turned = Math.abs(q.x - this.facing.x) + Math.abs(q.y - this.facing.y) + Math.abs(q.z - this.facing.z) + Math.abs(q.w - this.facing.w) > 0.0004;
    if (turned || rising || this.rising) {
      const matrix = new Matrix4();
      this.items.forEach((item, i) => {
        const p = displayPoint(item.wish, dome);
        matrix.makeRotationFromQuaternion(q).setPosition(p.x, p.y, p.z);
        this.mesh.setMatrixAt(i, matrix);
        matrix.setPosition(p.x, -p.y, p.z);
        this.mirror.setMatrixAt(i, matrix);
      });
      this.mesh.instanceMatrix.needsUpdate = this.mirror.instanceMatrix.needsUpdate = true;
      this.facing = { x: q.x, y: q.y, z: q.z, w: q.w };
    }
    this.rising = rising;
    if (this.flashIndex >= 0 && this.shared.uTime.value - this.flashStart >= 0.32) {
      this.flashIndex = -1;
      this.syncUniforms();
    }
    if (changed) this.write();
  }

  /** 누른 자리에서 가장 가까운 별을 고릅니다. 작은 별도 누르기 쉽게 손가락 크기만큼 여유를 둡니다. */
  pick(camera: PerspectiveCamera, x: number, y: number, width: number, height: number) {
    const point = new Vector3();
    let best: number | null = null;
    let nearest = 26;
    for (const item of this.items) {
      const p = this.place(item, true);
      point.set(p.x, p.y, p.z).project(camera);
      if (point.z > 1) continue;
      const gap = Math.hypot((point.x * 0.5 + 0.5) * width - x, (0.5 - point.y * 0.5) * height - y);
      if (gap < nearest) {
        nearest = gap;
        best = item.wish.id;
      }
    }
    return best;
  }

  dispose() {
    for (const mesh of [this.mesh, this.mirror]) {
      mesh.geometry.dispose();
      (mesh.material as ShaderMaterial).dispose();
      mesh.dispose();
    }
    this.picker.geometry.dispose();
    this.picker.dispose();
  }
}
