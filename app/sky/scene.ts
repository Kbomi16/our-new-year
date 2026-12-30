import {
  MathUtils, PerspectiveCamera, Vector2, Vector3, type Scene, type WebGLRenderer,
} from "three";
import { Group } from "three";
import { openingYaw } from "../../lib/sky-view";
import type { Wish } from "../../lib/wishes";
import { stage, sunHeight } from "../../lib/show";
import { createBackdrop, type Shared } from "./backdrop";
import { Fireworks } from "./fireworks";
import { StarField } from "./stars";

export type Frame = {
  /** 전체 타임라인 기준 시각. 연출 중이 아니면 null */
  show: number | null;
  /** 연출이 없을 때의 하늘. 0은 밤, 1은 해돋이 */
  dawn: number;
  /** 시트가 열려 있을 때의 전체 밝기 */
  dim: number;
};

/** 올려다보는 각도입니다. 양수가 위쪽입니다. */
export const pitch = { min: -0.10, max: 1.20, start: 0.115 };
export const defaultFov = 68;
export const eyeHeight = 1.7;

export class SkyScene {
  readonly group = new Group();
  private shared: Shared = {
    uTime: { value: 0 }, uDawn: { value: 0 }, uSun: { value: 0 }, uDim: { value: 1 }, uPixel: { value: 1 }, uCalm: { value: 0 },
    uDetail: { value: 1 }, uStars: { value: 1 },
  };
  private backdrop;
  private field: StarField;
  private fireworks: Fireworks;
  private calm: boolean;
  private started = false;
  private playing = false;
  private focus: number | null = null;
  private facing: number | null = null;
  private aiming: number | null = null;
  moved = false;
  /** 바라보는 방향입니다. yaw는 방위각, pitch는 올려다보는 각도입니다. */
  yaw = 0;
  tilt = pitch.start;
  private goal: { yaw: number; tilt: number; fov: number } | null = null;
  private fov = defaultFov;
  private opened = false;
  private beforeFocus: { yaw: number; tilt: number; fov: number } | null = null;
  private facedSun = false;
  private idle = 0;
  private spin = { yaw: 0, tilt: 0 };
  private parallax = new Vector2();

  constructor(mobile: boolean, calm: boolean) {
    this.calm = calm;
    this.shared.uCalm.value = calm ? 1 : 0;
    this.backdrop = createBackdrop(this.shared, mobile);
    this.field = new StarField(this.shared);
    this.fireworks = new Fireworks(this.shared, mobile);
    this.group.add(this.backdrop.group, this.field.group, this.fireworks.group);
  }

  setQuality(quality: number) {
    this.shared.uDetail.value = quality > 0 ? 1 : 0;
    const starGeometry = this.backdrop.stars.geometry;
    const starTotal = starGeometry.attributes.position.count;
    starGeometry.setDrawRange(0, Math.floor(starTotal * (quality >= 2 ? 1 : quality === 1 ? 0.65 : 0.38)));
    this.field.group.children[0].visible = quality > 0;
    for (const child of this.backdrop.group.children) {
      if (child.userData.mirror) child.visible = quality > 0;
    }
  }

  sync(items: Wish[], animate: boolean) {
    this.field.sync(items, animate);
    if (!this.opened && items.length) {
      this.yaw = openingYaw(items);
      this.opened = true;
    }
    this.look();
    this.aim();
  }

  rise(id: number) {
    this.field.rise(id);
  }

  /** 떠오르는 별의 방위각 쪽을 기본 시야각으로 바라봅니다. 별이 아직 없으면 다음 sync에서 맞춥니다. */
  face(id: number) {
    this.facing = id;
    this.look();
  }

  private look() {
    if (this.facing === null) return;
    const at = this.field.position(this.facing, new Vector3(), false);
    if (!at) return;
    const yaw = Math.atan2(at.x, -at.z);
    this.goal = { yaw: this.yaw + shortWay(this.yaw, yaw), tilt: pitch.start, fov: defaultFov };
    this.facing = null;
  }

  get count() {
    return this.field.count;
  }

  /** 사용자가 조작하면 자동 회전과 카메라 이동을 멈춥니다. */
  touch() {
    this.idle = 0;
    this.spin.yaw = this.spin.tilt = 0;
    if (!this.playing) this.goal = null;
  }

  markMoved() {
    this.moved = true;
    this.touch();
  }

  spotlight(id: number | null, turn: boolean) {
    this.field.spotlight(id);
    if (id === null || !turn || this.moved || this.calm || this.shared.uDawn.value > 0.85) {
      this.aiming = null;
      return;
    }
    this.aiming = id;
    this.aim();
  }

  flash(id: number) {
    if (this.calm) return;
    this.field.flash(id);
  }

  private aim() {
    if (this.aiming === null) return;
    const at = this.field.position(this.aiming, new Vector3(), false);
    if (!at) return;
    const yaw = Math.atan2(at.x, -at.z);
    this.goal = { yaw: this.yaw + shortWay(this.yaw, yaw), tilt: pitch.start, fov: defaultFov };
    this.aiming = null;
  }

  /** 손을 뗀 뒤에도 관성으로 조금 더 돌게 합니다. */
  fling(yaw: number, tilt: number) {
    if (this.playing || this.goal) return;
    this.spin.yaw = Math.max(-1.8, Math.min(1.8, yaw));
    this.spin.tilt = Math.max(-1.2, Math.min(1.2, tilt));
  }

  /** 별을 화면 위쪽에 두고 다가가듯 확대합니다. */
  setFocus(id: number | null) {
    this.focus = id;
    this.field.setFocus(id);
    this.idle = 0;
    if (id === null) {
      if (this.shared.uDawn.value > 0.98) this.goal = { yaw: this.yaw + shortWay(this.yaw, 0), tilt: pitch.start, fov: defaultFov };
      else if (this.beforeFocus) this.goal = this.beforeFocus;
      this.beforeFocus = null;
      return;
    }
    if (!this.beforeFocus) this.beforeFocus = { yaw: this.yaw, tilt: this.tilt, fov: this.fov };
    const at = this.field.position(id, new Vector3(), false);
    if (!at) return;
    const yaw = Math.atan2(at.x, -at.z);
    const tilt = Math.asin(MathUtils.clamp(at.y / at.length(), -1, 1));
    // 시트가 아래를 가리므로 별을 화면 위쪽에 두려고 조금 아래를 봅니다.
    this.goal = { yaw: this.yaw + shortWay(this.yaw, yaw), tilt: MathUtils.clamp(tilt - 0.16, pitch.min, pitch.max), fov: 46 };
  }

  pick(camera: PerspectiveCamera, x: number, y: number, width: number, height: number) {
    if (this.playing) return null;
    return this.field.pick(camera, x, y, width, height);
  }

  update(delta: number, camera: PerspectiveCamera, height: number, dpr: number, frame: Frame, auto: boolean) {
    const dt = Math.min(delta, 0.1);
    const s = this.shared;
    s.uTime.value += dt;
    s.uPixel.value = (Math.min(height, 1100) / 844) * dpr;
    const ease = this.started ? 1 - Math.exp(-dt * 2.2) : 1;

    const showing = frame.show !== null;
    if (showing && !this.playing) {
      this.fireworks.begin(0, this.yaw);
      this.goal = null;
    }
    this.playing = showing;
    if (frame.show !== null) {
      const now = stage(frame.show);
      s.uDawn.value = now.dawn;
      s.uSun.value = now.sun;
      // 해가 뜨기 시작하면 해 쪽으로 부드럽게 돌아갑니다.
      if (now.turn > 0) {
        const target = this.yaw + shortWay(this.yaw, 0);
        this.yaw += (target - this.yaw) * now.turn * (1 - Math.exp(-dt * 1.6));
        this.tilt += (pitch.start - this.tilt) * now.turn * (1 - Math.exp(-dt * 1.6));
      }
      this.fireworks.update(this.calm ? null : frame.show);
    } else {
      s.uDawn.value += (frame.dawn - s.uDawn.value) * ease;
      s.uSun.value += (frame.dawn - s.uSun.value) * ease;
      if (frame.dawn > 0.98 && !this.facedSun) {
        this.goal = { yaw: this.yaw + shortWay(this.yaw, 0), tilt: pitch.start, fov: defaultFov };
        this.facedSun = true;
      }
      this.fireworks.update(null);
      if (Math.abs(frame.dawn - s.uDawn.value) > 0.45) {
        s.uDawn.value = frame.dawn;
        s.uSun.value = frame.dawn;
      }
    }
    s.uDim.value += (frame.dim - s.uDim.value) * (this.started ? 1 - Math.exp(-dt * 6) : 1);
    this.started = true;

    if (this.goal) {
      const k = this.calm ? 1 : 1 - Math.exp(-dt * 3.4);
      this.yaw += (this.goal.yaw - this.yaw) * k;
      this.tilt += (this.goal.tilt - this.tilt) * k;
      this.fov += (this.goal.fov - this.fov) * k;
    } else {
      this.fov += (defaultFov - this.fov) * (1 - Math.exp(-dt * 3));
      if (!auto) this.spin.yaw = this.spin.tilt = 0;
      const coast = Math.abs(this.spin.yaw) > 0.002 || Math.abs(this.spin.tilt) > 0.002;
      if (coast) {
        this.yaw += this.spin.yaw * dt;
        this.tilt += this.spin.tilt * dt;
        const decay = Math.exp(-dt * (this.calm ? 8 : 3.4));
        this.spin.yaw *= decay;
        this.spin.tilt *= decay;
        this.idle = 0;
      } else {
        this.spin.yaw = this.spin.tilt = 0;
        this.idle += dt;
      }
      if (this.calm) this.spin.yaw = this.spin.tilt = 0;
    }
    this.tilt = MathUtils.clamp(this.tilt, pitch.min, pitch.max);

    // 관측자 자리에서 고개를 돌리는 시점입니다. 돌 때 자리를 아주 조금 옮겨 산의 시차를 만듭니다.
    const sway = this.calm ? 0 : 1;
    this.parallax.x += (Math.sin(this.yaw) * 0.0 - this.parallax.x) * 0.1;
    camera.position.set(Math.sin(this.yaw) * 0.9 * sway, eyeHeight, -Math.cos(this.yaw) * 0.9 * sway);
    const look = new Vector3(
      Math.sin(this.yaw) * Math.cos(this.tilt),
      Math.sin(this.tilt),
      -Math.cos(this.yaw) * Math.cos(this.tilt),
    );
    camera.lookAt(camera.position.clone().add(look));
    if (Math.abs(camera.fov - this.fov) > 0.01) {
      camera.fov = this.fov;
      camera.updateProjectionMatrix();
    }
    this.backdrop.sky.position.copy(camera.position);
    this.field.update(dt, camera);
  }

  /** 내 별 말풍선을 놓을 화면 위치입니다. 화면 밖이거나 뒤에 있으면 null입니다. */
  project(id: number, camera: PerspectiveCamera, width: number, height: number) {
    const at = this.field.position(id);
    if (!at) return null;
    const view = at.clone().applyMatrix4(camera.matrixWorldInverse);
    if (view.z > 0) return null;
    at.project(camera);
    const x = (at.x * 0.5 + 0.5) * width, y = (0.5 - at.y * 0.5) * height;
    if (x < 0 || y < 0 || x > width || y > height) return null;
    return { x, y };
  }

  /** 지금 장면을 세로 이미지로 그립니다. 그린 직후 같은 작업 안에서 복사하므로 빈 이미지가 되지 않습니다. */
  capture(gl: WebGLRenderer, scene: Scene, camera: PerspectiveCamera, width: number, height: number) {
    const size = gl.getSize(new Vector2());
    const dpr = gl.getPixelRatio();
    const { aspect, fov } = camera;
    const pixel = this.shared.uPixel.value;
    const dim = this.shared.uDim.value;
    const output = document.createElement("canvas");
    output.width = width;
    output.height = height;
    try {
      gl.setPixelRatio(1);
      gl.setSize(width, height, false);
      camera.aspect = width / height;
      camera.fov = defaultFov;
      camera.updateProjectionMatrix();
      this.shared.uPixel.value = height / 844;
      this.shared.uDim.value = 1;
      gl.render(scene, camera);
      output.getContext("2d")!.drawImage(gl.domElement, 0, 0);
    } finally {
      gl.setPixelRatio(dpr);
      gl.setSize(size.x, size.y, false);
      camera.aspect = aspect;
      camera.fov = fov;
      camera.updateProjectionMatrix();
      this.shared.uPixel.value = pixel;
      this.shared.uDim.value = dim;
      gl.render(scene, camera);
    }
    return output;
  }

  /** 해의 화면 위치와 반지름입니다. 이름표가 해를 피할 때 씁니다. */
  sunScreen(camera: PerspectiveCamera, width: number, height: number) {
    if (this.shared.uSun.value <= 0.02) return null;
    const y = sunHeight(this.shared.uSun.value);
    const at = new Vector3(0, y, -1).normalize().multiplyScalar(600);
    const view = at.clone().applyMatrix4(camera.matrixWorldInverse);
    if (view.z > 0) return null;
    at.project(camera);
    const grow = Math.min(1, Math.max(0, (this.shared.uDawn.value - 0.19825) / (0.94 - 0.19825)));
    const radius = (0.068 + (0.082 - 0.068) * grow * grow * (3 - 2 * grow)) * height / (camera.fov * Math.PI / 180);
    return { x: (at.x * 0.5 + 0.5) * width, y: (0.5 - at.y * 0.5) * height, radius };
  }

  dispose() {
    this.field.dispose();
    this.fireworks.dispose();
    this.backdrop.group.traverse(object => {
      const mesh = object as { geometry?: { dispose: () => void }; material?: { dispose: () => void } };
      mesh.geometry?.dispose();
      mesh.material?.dispose();
    });
  }
}

/** from에서 to로 가는 가장 짧은 각도 차이입니다. */
function shortWay(from: number, to: number) {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}
