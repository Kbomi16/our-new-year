import {
  AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, Group,
  InstancedBufferAttribute, InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshBasicMaterial, Points,
  RingGeometry, ShaderMaterial, SphereGeometry, SplineCurve, TorusGeometry, Vector2, Vector3,
  type Camera, type IUniform, type Raycaster,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { colors, type Lantern } from "../../lib/lanterns";
import { seeded } from "../../lib/random";
import type { Shared } from "./backdrop";
import { floatGlsl, raw } from "./glsl";

const height = 2.4;
const profile: [number, number][] = [
  [0.73, -1.2], [0.76, -0.85], [0.79, -0.4], [0.81, 0.05], [0.81, 0.42], [0.785, 0.74],
  [0.71, 0.98], [0.57, 1.12], [0.36, 1.185], [0.16, 1.2], [0.0001, 1.205],
];
const palette = Object.fromEntries(Object.entries(colors).map(([key, { hex }]) => [key, raw(hex)]));

function part(geometry: BufferGeometry, kind: number) {
  const count = geometry.getAttribute("position").count;
  geometry.setAttribute("aPart", new BufferAttribute(new Float32Array(count).fill(kind), 1));
  return geometry;
}

function nearGeometry() {
  // 눌러서 크게 볼 때 각져 보이지 않게 곡선으로 이어 줍니다.
  const curve = new SplineCurve(profile.map(([x, y]) => new Vector2(x, y)));
  const paper = new LatheGeometry(curve.getSpacedPoints(17).map(point => point.setX(Math.max(point.x, 0.0001))), 32);
  const rim = new TorusGeometry(0.73, 0.032, 6, 40).rotateX(Math.PI / 2).translate(0, -1.2, 0);
  const barA = new BoxGeometry(1.44, 0.026, 0.026).translate(0, -1.2, 0);
  const barB = new BoxGeometry(0.026, 0.026, 1.44).translate(0, -1.2, 0);
  const flame = new SphereGeometry(0.15, 10, 8).scale(1, 0.8, 1).translate(0, -1.1, 0);
  return mergeGeometries([part(paper, 0), part(rim, 1), part(barA, 1), part(barB, 1), part(flame, 2)])!;
}

function farGeometry() {
  const points = [0, 2, 4, 6, 8, 10].map(i => new Vector2(...profile[i]));
  return part(new LatheGeometry(points, 9), 0);
}

function paperMaterial(shared: Shared, others: IUniform<number>, mirror: boolean) {
  return new ShaderMaterial({
    uniforms: { ...shared, uOthers: others },
    side: DoubleSide,
    transparent: true,
    depthWrite: !mirror,
    depthTest: !mirror,
    vertexShader: `
      attribute float aSeed, aGlow, aPart;
      varying vec3 vTint, vNormal2, vView;
      varying vec2 vUv2;
      varying float vPart, vH, vY, vGlow, vSeed;
      ${floatGlsl}
      void main() {
        float size = length(instanceMatrix[0].xyz);
        float yaw = aSeed * 6.283, c = cos(yaw), s = sin(yaw);
        mat3 turn = mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c);
        float lean = sin(uTime * (0.4 + aSeed * 0.3) + aSeed * 30.0) * 0.045 * uSway;
        vec3 body = turn * position;
        body.x += body.y * lean;
        vec3 world = floating(instanceMatrix[3].xyz, aSeed) + body * size;
        vec3 n = turn * normal;
        vY = world.y;
        ${mirror ? `
        world.x += sin(world.y * 2.4 + uTime * 1.3) * 0.07;
        world.y = -world.y;
        n.y = -n.y;` : ""}
        vTint = instanceColor;
        vNormal2 = n;
        vView = cameraPosition - world;
        vUv2 = uv;
        vPart = aPart;
        vH = (position.y + ${(height / 2).toFixed(1)}) / ${height.toFixed(1)};
        vGlow = aGlow;
        vSeed = aSeed;
        gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
      }`,
    fragmentShader: `
      uniform float uTime, uDawn, uDim, uBright, uOthers;
      varying vec3 vTint, vNormal2, vView;
      varying vec2 vUv2;
      varying float vPart, vH, vY, vGlow, vSeed;
      void main() {
        if (vY < 0.0) discard;
        float range = length(vView);
        bool inside = ${mirror ? "gl_FrontFacing" : "!gl_FrontFacing"};
        float flicker = 0.97 + 0.03 * sin(uTime * (3.0 + vSeed * 2.0) + vSeed * 90.0);
        float power = uBright * 0.6 + vGlow;
        vec3 color;
        if (vPart > 1.5) color = vec3(1.0, 0.97, 0.86);
        else if (vPart > 0.5) color = vec3(0.2, 0.09, 0.05);
        else if (inside) color = mix(vTint * vec3(1.05, 0.95, 0.75), vec3(1.0, 0.95, 0.74), 1.0 - smoothstep(0.0, 0.5, vH));
        else {
          color = mix(vTint * vec3(0.99, 0.87, 0.8), vTint, smoothstep(0.0, 0.5, vH));
          color = mix(color, vTint * vec3(0.93, 0.94, 0.98), smoothstep(0.72, 1.0, vH));
          color *= 0.985 + 0.02 * cos(vUv2.x * 6.283 * 9.0) + 0.012 * cos(vUv2.x * 6.283 * 23.0);
          float seam = min(abs(vH - 0.3), min(abs(vH - 0.6), abs(vH - 0.86)));
          color *= 1.0 - 0.045 * (1.0 - smoothstep(0.0, 0.01, seam));
          float facing = abs(dot(normalize(vNormal2), vView / range));
          color *= mix(0.93, 1.03, smoothstep(0.0, 0.7, facing));
          color += vec3(0.1, 0.075, 0.03) * (1.0 - smoothstep(0.0, 0.42, vH)) * facing;
        }
        if (vPart < 0.5 || vPart > 1.5) {
          color *= flicker;
          vec3 lit = color * 1.08 + vec3(0.1, 0.07, 0.05) + vec3(0.12, 0.16, 0.14) * (1.0 - smoothstep(0.0, 0.75, vH));
          color = mix(color, min(lit, vec3(1.0)), min(power, 1.0));
        }
        color = mix(color, color * vec3(1.0, 0.95, 0.93) + vec3(0.03, 0.015, 0.03), uDawn);
        color *= mix(uDim * uOthers, 1.0, vGlow);
        float alpha = smoothstep(1.6, 3.0, range);
        ${mirror ? `
        color = mix(color * vec3(0.74, 0.27, 0.3), color * vec3(0.98, 0.72, 0.7), uDawn);
        if (vPart > 0.5) alpha *= 0.45;
        alpha *= (0.42 + 0.1 * sin(vY * 9.0 + uTime * 1.7)) * (1.0 - smoothstep(3.0, 22.0, vY));` : ""}
        gl_FragColor = vec4(color, alpha);
      }`,
  });
}

function haloMaterial(shared: Shared, others: IUniform<number>) {
  return new ShaderMaterial({
    uniforms: { ...shared, uOthers: others },
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: AdditiveBlending,
    vertexShader: `
      attribute float aSeed, aGlow, aSize;
      uniform float uPixel;
      varying vec3 vColor;
      varying float vGlow;
      ${floatGlsl}
      void main() {
        vec3 world = floating(position, aSeed);
        vec4 view = viewMatrix * vec4(world, 1.0);
        gl_Position = projectionMatrix * view;
        // 투영 행렬의 [1][1]로 화각이 바뀌어도 풍등과 같은 비율로 커지게 합니다.
        gl_PointSize = min(aSize * (5.4 + aGlow * 2.4) * projectionMatrix[1][1] * 422.0 * uPixel / max(-view.z, 1.0), 620.0);
        if (world.y < -0.6) gl_PointSize = 0.0;
        vColor = color;
        vGlow = aGlow;
      }`,
    fragmentShader: `
      uniform float uDawn, uDim, uBright, uOthers;
      varying vec3 vColor;
      varying float vGlow;
      void main() {
        float r = length(gl_PointCoord - 0.5) * 2.0;
        float light = pow(max(1.0 - r, 0.0), 2.2);
        float strength = mix(0.42, 0.16, uDawn) * (1.0 + uBright * 1.1 + vGlow * 0.9);
        gl_FragColor = vec4(vColor * vec3(1.0, 0.8, 0.72), light * strength * mix(uDim * uOthers, 1.0, vGlow));
      }`,
  });
}

type Item = {
  id: number;
  lantern: Lantern;
  seed: number;
  at: Vector3;
  size: number;
  glow: number;
  from: Vector3;
  fromSize: number;
  to: Vector3;
  toSize: number;
  toGlow: number;
  time: number;
  duration: number;
  motion: "still" | "move" | "rise";
  near: boolean;
  slot: number;
  index: number;
};

/** 오래된 풍등이 물러나는 자리입니다. 같은 방향의 먼 하늘에서 id마다 정해진 곳입니다. */
export function farPlace(lantern: Lantern, out: Vector3) {
  const random = seeded(`far-${lantern.id}`);
  const near = Math.atan2(lantern.position.x, -lantern.position.z);
  const azimuth = near * 0.55 + (random() * 2 - 1) * 1.15;
  const radius = 48 + 92 * Math.sqrt(random());
  const elevation = 0.012 + 0.5 * random() ** 1.3;
  return out.set(Math.sin(azimuth) * radius, 3 + Math.tan(elevation) * radius, -Math.cos(azimuth) * radius);
}

const farSize = 0.72;
const helper = new Matrix4();

function layer(geometry: BufferGeometry, front: ShaderMaterial, back: ShaderMaterial, capacity: number) {
  const mesh = new InstancedMesh(geometry, front, capacity);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(capacity * 3), 3);
  geometry.setAttribute("aSeed", new InstancedBufferAttribute(new Float32Array(capacity), 1));
  geometry.setAttribute("aGlow", new InstancedBufferAttribute(new Float32Array(capacity), 1));
  const mirror = new InstancedMesh(geometry, back, 0);
  mirror.instanceMatrix = mesh.instanceMatrix;
  mirror.instanceColor = mesh.instanceColor;
  mesh.frustumCulled = mirror.frustumCulled = false;
  mirror.renderOrder = 3;
  mesh.renderOrder = 5;
  return { mesh, mirror, capacity };
}

export class LanternField {
  readonly group = new Group();
  private items = new Map<number, Item>();
  private order: Item[] = [];
  private moving = new Set<Item>();
  private near;
  private far;
  private halo: Points;
  private ring: Mesh;
  private picker: InstancedMesh;
  private others = { value: 1 };
  private front;
  private back;
  private quality = 2;
  private focus: number | null = null;
  private focusPoint = new Vector3();
  private nearLimit: number;
  private shared: Shared;
  private trail: (at: Vector3, seconds: number) => void;

  constructor(shared: Shared, nearLimit: number, trail: (at: Vector3, seconds: number) => void) {
    this.shared = shared;
    this.nearLimit = nearLimit;
    this.trail = trail;
    this.front = paperMaterial(shared, this.others, false);
    this.back = paperMaterial(shared, this.others, true);
    this.near = layer(nearGeometry(), this.front, this.back, nearLimit + 2);
    this.far = layer(farGeometry(), this.front, this.back, 256);
    this.halo = new Points(new BufferGeometry(), haloMaterial(shared, this.others));
    this.halo.renderOrder = 4;
    this.halo.frustumCulled = false;
    this.sizeHalo(nearLimit + 258);
    this.ring = new Mesh(new RingGeometry(1.62, 1.665, 96), new MeshBasicMaterial({
      color: raw("#ffdf9a"), transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false,
    }));
    this.ring.renderOrder = 6;
    this.ring.visible = false;
    this.picker = new InstancedMesh(farGeometry(), new MeshBasicMaterial({ side: DoubleSide }), 256);
    this.group.add(this.halo, this.near.mirror, this.far.mirror, this.near.mesh, this.far.mesh, this.ring);
  }

  get count() {
    return this.order.length;
  }

  position(id: number) {
    return this.items.get(id)?.lantern.position ?? null;
  }

  /** 분위기 입자가 출발할 풍등 자리입니다. */
  origins() {
    return this.order.map(item => item.at);
  }

  setQuality(quality: number) {
    this.quality = quality;
    this.near.mirror.visible = quality > 0;
    this.far.mirror.visible = quality > 1;
    this.halo.visible = quality > 0;
  }

  /** 소원 하나를 풍등 하나로 맞춥니다. animate가 false면 모두 제자리에 바로 둡니다. */
  sync(lanterns: Lantern[], mine: number | undefined, animate: boolean) {
    const alive = new Set(lanterns.map(item => item.id));
    for (const [id, item] of this.items) {
      if (!alive.has(id)) {
        this.items.delete(id);
        this.moving.delete(item);
      }
    }
    const fresh = lanterns.filter(item => !this.items.has(item.id));
    const rise = animate && fresh.length <= 12;
    for (const lantern of fresh) {
      this.items.set(lantern.id, {
        id: lantern.id, lantern, seed: seeded(lantern.id)(), at: new Vector3(), size: 1, glow: 0,
        from: new Vector3(), fromSize: 1, to: new Vector3(), toSize: 1, toGlow: 0,
        time: 0, duration: 0, motion: "still", near: false, slot: 0, index: 0,
      });
    }
    const isFresh = new Set(fresh.map(item => item.id));
    this.order = lanterns.map((lantern, index) => {
      const item = this.items.get(lantern.id)!;
      item.lantern = lantern;
      const isNear = index < this.nearLimit || lantern.id === mine;
      if (isFresh.has(item.id)) {
        item.near = isNear;
        this.home(item);
        if (rise) {
          item.from.copy(item.to).setY(-2.6);
          item.fromSize = item.size = item.toSize;
          item.at.copy(item.from);
          this.start(item, "rise", 4.6);
        } else {
          item.at.copy(item.to);
          item.size = item.toSize;
        }
      } else if (item.near !== isNear) {
        item.near = isNear;
        if (item.id !== this.focus) {
          this.home(item);
          item.from.copy(item.at);
          item.fromSize = item.size;
          if (animate) this.start(item, "move", 3.2);
          else {
            item.at.copy(item.to);
            item.size = item.toSize;
          }
        }
      }
      return item;
    });
    this.layout();
  }

  /** 고른 풍등을 point로 데려오고, null이면 제자리로 돌려보냅니다. */
  setFocus(id: number | null, point: Vector3) {
    this.focusPoint.copy(point);
    if (id === this.focus) return;
    const previous = this.focus === null ? undefined : this.items.get(this.focus);
    this.focus = id;
    if (previous) {
      this.home(previous);
      previous.toGlow = 0;
      previous.from.copy(previous.at);
      previous.fromSize = previous.size;
      this.start(previous, "move", 1.1);
    }
    const next = id === null ? undefined : this.items.get(id);
    if (next) {
      next.to.copy(point);
      next.toSize = 1;
      next.toGlow = 1;
      next.from.copy(next.at);
      next.fromSize = next.size;
      this.start(next, "move", 1.1);
    }
    this.layout();
  }

  update(dt: number, camera: Camera) {
    const ease = 1 - Math.exp(-dt * 5);
    this.others.value += ((this.focus === null ? 1 : 0.72) - this.others.value) * ease;
    for (const item of this.moving) {
      item.time += dt;
      const t = Math.min(1, item.time / item.duration);
      const k = item.motion === "rise" ? 1 - (1 - t) ** 3 : t * t * (3 - 2 * t);
      item.at.lerpVectors(item.from, item.to, k);
      item.size = item.fromSize + (item.toSize - item.fromSize) * k;
      item.glow += (Math.max(item.toGlow, item.motion === "rise" ? 0.8 * (1 - t) : 0) - item.glow) * ease;
      if (item.motion === "rise") this.trail(item.at, dt);
      if (t >= 1 && Math.abs(item.glow - item.toGlow) < 0.01) {
        item.glow = item.toGlow;
        item.motion = "still";
        this.moving.delete(item);
      }
      this.write(item);
    }
    const focused = this.focus === null ? undefined : this.items.get(this.focus);
    const material = this.ring.material as MeshBasicMaterial;
    material.opacity += ((focused ? 0.95 : 0) - material.opacity) * ease;
    this.ring.visible = material.opacity > 0.02;
    if (focused) {
      this.sway(focused, this.ring.position);
      this.ring.quaternion.copy(camera.quaternion);
      this.ring.scale.setScalar(focused.size * (1 + Math.sin(this.shared.uTime.value * 2) * 0.012));
    }
  }

  /** 누른 자리의 풍등 id를 찾습니다. 작은 풍등은 손가락 크기만큼 여유를 둡니다. */
  pick(raycaster: Raycaster, pointer: Vector2, camera: Camera, width: number, screenHeight: number) {
    const count = this.order.length;
    if (!count) return null;
    if (this.picker.instanceMatrix.count < count) {
      const { geometry, material } = this.picker;
      this.picker.dispose();
      this.picker = new InstancedMesh(geometry, material, Math.ceil(count * 1.5));
    }
    const at = new Vector3();
    for (const item of this.order) {
      this.sway(item, at);
      this.picker.setMatrixAt(item.index, helper.makeScale(item.size, item.size, item.size).setPosition(at));
    }
    this.picker.count = count;
    this.picker.boundingSphere = null;
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObject(this.picker, false)[0];
    if (hit?.instanceId !== undefined) return this.order[hit.instanceId].id;

    let best: number | null = null;
    let nearest = 22;
    for (const item of this.order) {
      this.sway(item, at).project(camera);
      if (at.z > 1) continue;
      const gap = Math.hypot((at.x - pointer.x) * width / 2, (at.y - pointer.y) * screenHeight / 2);
      if (gap < nearest) {
        nearest = gap;
        best = item.id;
      }
    }
    return best;
  }

  dispose() {
    this.picker.geometry.dispose();
    (this.picker.material as MeshBasicMaterial).dispose();
    this.picker.dispose();
  }

  /** glsl.ts의 floating()에서 평소 흔들림만 옮긴 식입니다. */
  private sway(item: Item, out: Vector3) {
    const t = this.shared.uTime.value, s = item.seed, k = this.shared.uSway.value;
    return out.copy(item.at).set(
      item.at.x + Math.sin(t * (0.31 + 0.22 * s) + s * 41) * 0.24 * k,
      item.at.y + Math.sin(t * (0.47 + 0.31 * s) + s * 73) * 0.3 * k,
      item.at.z,
    );
  }

  private home(item: Item) {
    if (item.near) {
      const { x, y, z } = item.lantern.position;
      item.to.set(x, y, z);
      item.toSize = 1;
    } else {
      farPlace(item.lantern, item.to);
      item.toSize = farSize;
    }
  }

  private start(item: Item, motion: Item["motion"], duration: number) {
    item.time = 0;
    item.duration = duration;
    item.motion = motion;
    this.moving.add(item);
  }

  private sizeHalo(capacity: number) {
    const geometry = new BufferGeometry();
    for (const [name, size] of [["position", 3], ["color", 3], ["aSeed", 1], ["aGlow", 1], ["aSize", 1]] as const) {
      geometry.setAttribute(name, new BufferAttribute(new Float32Array(capacity * size), size));
    }
    this.halo.geometry.dispose();
    this.halo.geometry = geometry;
  }

  private layout() {
    const farCount = this.order.reduce((sum, item) => sum + (item.near || item.id === this.focus ? 0 : 1), 0);
    if (farCount > this.far.capacity) {
      this.group.remove(this.far.mesh, this.far.mirror);
      this.far.mesh.geometry.dispose();
      this.far.mesh.dispose();
      this.far = layer(farGeometry(), this.front, this.back, Math.ceil(farCount * 1.5));
      this.group.add(this.far.mirror, this.far.mesh);
      this.setQuality(this.quality);
    }
    if (this.order.length > this.halo.geometry.getAttribute("position").count) this.sizeHalo(Math.ceil(this.order.length * 1.5));
    let near = 0, far = 0;
    this.order.forEach((item, index) => {
      item.index = index;
      item.slot = item.near || item.id === this.focus ? near++ : far++;
      this.write(item);
    });
    this.near.mesh.count = this.near.mirror.count = near;
    this.far.mesh.count = this.far.mirror.count = far;
    this.halo.geometry.setDrawRange(0, this.order.length);
  }

  private write(item: Item) {
    const { mesh } = item.near || item.id === this.focus ? this.near : this.far;
    const tint = palette[item.lantern.color];
    const { x, y, z } = item.at;
    mesh.setMatrixAt(item.slot, helper.makeScale(item.size, item.size, item.size).setPosition(x, y, z));
    mesh.instanceColor!.setXYZ(item.slot, tint.r, tint.g, tint.b);
    const seed = mesh.geometry.getAttribute("aSeed");
    const glow = mesh.geometry.getAttribute("aGlow");
    seed.setX(item.slot, item.seed);
    glow.setX(item.slot, item.glow);
    mesh.instanceMatrix.needsUpdate = mesh.instanceColor!.needsUpdate = true;
    (seed as BufferAttribute).needsUpdate = (glow as BufferAttribute).needsUpdate = true;

    const halo = this.halo.geometry.attributes as Record<string, BufferAttribute>;
    halo.position.setXYZ(item.index, x, y - item.size * 0.25, z);
    halo.color.setXYZ(item.index, tint.r, tint.g, tint.b);
    halo.aSeed.setX(item.index, item.seed);
    halo.aGlow.setX(item.index, item.glow);
    halo.aSize.setX(item.index, item.size);
    for (const name of ["position", "color", "aSeed", "aGlow", "aSize"]) halo[name].needsUpdate = true;
  }
}
