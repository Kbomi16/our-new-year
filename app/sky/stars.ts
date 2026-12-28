import {
  BufferAttribute, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, Matrix4,
  AdditiveBlending, MeshBasicMaterial, PlaneGeometry, ShaderMaterial, Vector3, type Camera, type PerspectiveCamera,
} from "three";
import { skyPoint, type Tint, type Wish } from "../../lib/wishes";
import type { Shared } from "./backdrop";

const dome = 600;
const tints: Record<Tint, [number, number, number]> = {
  white: [1, 1, 1],
  warm: [1, 0.9, 0.74],
  blue: [0.74, 0.84, 1],
};

function material(shared: Shared, mirror: boolean) {
  return new ShaderMaterial({
    uniforms: { ...shared },
    transparent: true,
    depthWrite: false,
    depthTest: false,
    vertexShader: `
      attribute float aSize, aBright, aSeed, aBorn, aGlow;
      uniform float uTime, uPixel;
      varying vec3 vTint;
      varying float vBright, vSeed, vGlow, vFade;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 center = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        vec4 view = viewMatrix * vec4(center, 1.0);
        // 새로 뜬 별은 작게 시작해 은은하게 밝아집니다.
        float born = aBorn < 0.0 ? 1.0 : smoothstep(0.0, 1.6, uTime - aBorn);
        float size = aSize * (1.0 + aGlow * 0.45) * mix(0.3, 1.0, born);
        ${mirror ? "// 호수에 비친 별은 수면 아래로 뒤집어 그립니다.\n        center.y = -center.y;\n        view = viewMatrix * vec4(center, 1.0);" : ""}
        view.xy += position.xy * size * ${mirror ? "vec2(7.0, 16.0)" : "9.0"};
        gl_Position = projectionMatrix * view;
        vTint = instanceColor;
        vBright = aBright * born;
        vSeed = aSeed;
        vGlow = aGlow;
        vFade = ${mirror ? "0.85" : "1.0"};
      }`,
    fragmentShader: `
      uniform float uTime, uDawn, uDim, uCalm;
      varying vec3 vTint;
      varying float vBright, vSeed, vGlow, vFade;
      varying vec2 vUv;
      void main() {
        float r = length(vUv * 2.0 - 1.0);
        float twinkle = 1.0 - (0.28 - uCalm * 0.18) * (0.5 + 0.5 * sin(uTime * (1.2 + fract(vSeed) * 2.4) + vSeed * 50.0));
        float core = smoothstep(0.42, 0.0, r);
        float halo = pow(max(1.0 - r, 0.0), 2.2) * 0.55;
        // 밝은 별에는 짧은 빛살을 더합니다.
        float spike = (pow(max(1.0 - abs(vUv.x * 2.0 - 1.0) * 9.0, 0.0), 2.0) + pow(max(1.0 - abs(vUv.y * 2.0 - 1.0) * 9.0, 0.0), 2.0))
          * max(1.0 - r, 0.0) * 0.35;
        float light = min(1.0, core + halo + spike) * (0.35 + 0.65 * vBright) * twinkle * (1.0 + vGlow * 0.6);
        // 해돋이 하늘에서는 은은하게 남습니다.
        light *= mix(1.0, 0.55, uDawn);
        gl_FragColor = vec4(vTint * light * vFade * uDim, 1.0);
      }`,
    blending: AdditiveBlending,
  });
}

type Item = { wish: Wish; born: number; glow: number; index: number };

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
    for (const name of ["aSize", "aBright", "aSeed", "aBorn", "aGlow"]) {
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

  position(id: number, out = new Vector3()) {
    const item = this.byId.get(id);
    if (!item) return null;
    const p = skyPoint(item.wish, dome);
    return out.set(p.x, p.y, p.z);
  }

  setFocus(id: number | null) {
    this.focus = id;
  }

  /** 소원 하나를 별 하나로 맞춥니다. animate가 false면 처음부터 밝게 보여 줍니다. */
  sync(wishes: Wish[], animate: boolean) {
    const alive = new Set(wishes.map(wish => wish.id));
    for (const id of this.byId.keys()) if (!alive.has(id)) this.byId.delete(id);
    const fresh = wishes.filter(wish => !this.byId.has(wish.id));
    const appear = animate && fresh.length <= 12;
    for (const wish of fresh) this.byId.set(wish.id, { wish, born: appear ? this.shared.uTime.value : -1, glow: 0, index: 0 });
    this.items = wishes.map((wish, index) => {
      const item = this.byId.get(wish.id)!;
      item.wish = wish;
      item.index = index;
      return item;
    });
    if (this.items.length > this.capacity) this.grow(Math.ceil(this.items.length * 1.5));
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
      const p = skyPoint(item.wish, dome);
      matrix.makeTranslation(p.x, p.y, p.z);
      const tint = tints[item.wish.tint] ?? tints.white;
      for (const mesh of [this.mesh, this.mirror]) {
        mesh.setMatrixAt(i, matrix);
        mesh.instanceColor!.setXYZ(i, ...tint);
        const g = mesh.geometry.attributes as Record<string, BufferAttribute>;
        g.aSize.setX(i, item.wish.size);
        g.aBright.setX(i, item.wish.brightness);
        g.aSeed.setX(i, (item.wish.twinkleSeed % 1000) / 1000);
        g.aBorn.setX(i, item.born);
        g.aGlow.setX(i, item.glow);
      }
    });
    for (const mesh of [this.mesh, this.mirror]) {
      mesh.count = this.items.length;
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor!.needsUpdate = true;
      for (const name of ["aSize", "aBright", "aSeed", "aBorn", "aGlow"]) mesh.geometry.attributes[name].needsUpdate = true;
    }
  }

  update(dt: number, camera: Camera) {
    const ease = 1 - Math.exp(-dt * 6);
    let changed = false;
    for (const item of this.items) {
      const target = item.wish.id === this.focus ? 1 : 0;
      if (Math.abs(item.glow - target) > 0.002) {
        item.glow += (target - item.glow) * ease;
        changed = true;
      }
    }
    // 사각형이 늘 카메라를 향하게 합니다.
    const q = camera.quaternion;
    const matrix = new Matrix4();
    this.items.forEach((item, i) => {
      const p = skyPoint(item.wish, dome);
      matrix.makeRotationFromQuaternion(q).setPosition(p.x, p.y, p.z);
      this.mesh.setMatrixAt(i, matrix);
      matrix.setPosition(p.x, -p.y, p.z);
      this.mirror.setMatrixAt(i, matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = this.mirror.instanceMatrix.needsUpdate = true;
    if (changed) this.write();
  }

  /** 누른 자리에서 가장 가까운 별을 고릅니다. 작은 별도 누르기 쉽게 손가락 크기만큼 여유를 둡니다. */
  pick(camera: PerspectiveCamera, x: number, y: number, width: number, height: number) {
    const point = new Vector3();
    let best: number | null = null;
    let nearest = 26;
    for (const item of this.items) {
      const p = skyPoint(item.wish, dome);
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
