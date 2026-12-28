import { Group, MathUtils, PerspectiveCamera, Raycaster, Spherical, Vector2, Vector3, type WebGLRenderer, type Scene } from "three";
import type { Lantern } from "../../lib/lanterns";
import { smooth, stage } from "../../lib/show";
import { facing, lookAzimuth, view } from "../../lib/view";
import { createBackdrop, type Shared } from "./backdrop";
import { LanternField } from "./lanterns";
import { NewYear, Trail } from "./particles";

export type Frame = {
  /** 전체 타임라인 기준 시각. 연출 중이 아니면 null */
  show: number | null;
  /** 연출이 없을 때의 하늘. 0은 밤, 1은 해돋이 */
  dawn: number;
  /** 마지막 10초의 밝기 */
  bright: number;
  /** 작성 화면이나 시트가 열려 있을 때의 전체 밝기 */
  dim: number;
};

const target = new Vector3(0, view.targetY, 0);
const forward = new Vector3();

export class SkyScene {
  readonly group = new Group();
  private shared: Shared = {
    uTime: { value: 0 }, uDawn: { value: 0 }, uDim: { value: 1 }, uBright: { value: 0 }, uFlash: { value: 0 },
    uPixel: { value: 1 }, uSway: { value: 1 }, uLift: { value: 0 }, uArrive: { value: 1 }, uReturning: { value: 0 },
  };
  private backdrop;
  private field: LanternField;
  private newYear: NewYear;
  private raycaster = new Raycaster();
  private calm: boolean;
  private started = false;
  private playing = false;
  private focus: number | null = null;
  private look: number | null = null;
  private pose: Spherical | null = null;
  private aspect = 0;
  private theta = 0;

  constructor(mobile: boolean, calm: boolean) {
    this.calm = calm;
    this.shared.uSway.value = calm ? 0.3 : 1;
    this.backdrop = createBackdrop(this.shared, mobile);
    const trail = new Trail(this.shared);
    this.field = new LanternField(this.shared, mobile ? 120 : 200, (at, seconds) => trail.emit(at, seconds));
    this.newYear = new NewYear(this.shared, mobile, calm);
    this.group.add(this.backdrop.group, this.field.group, trail.mesh, this.newYear.group);
  }

  setQuality(quality: number) {
    this.backdrop.setQuality(quality);
    this.field.setQuality(quality);
  }

  sync(items: Lantern[], mine: number | undefined, animate: boolean) {
    this.field.sync(items, mine, animate);
  }

  /** 풍등을 카메라 앞으로 데려오고 그쪽을 바라봅니다. */
  setFocus(id: number | null) {
    this.focus = id;
    if (id === null) return this.field.setFocus(null, target);
    this.turnTo(id);
    this.field.setFocus(id, this.front(this.pose!, 8.6, 1.86));
  }

  /** 풍등을 데려오지 않고 카메라만 그쪽으로 돌려 조금 확대합니다. null이면 확대만 되돌립니다. */
  setLook(id: number | null) {
    if (id !== null) {
      const position = this.field.position(id);
      this.pose = new Spherical(view.lookDistance, view.polar, position ? lookAzimuth(position) : 0);
    } else if (this.look !== null) {
      this.pose = new Spherical(view.distance, view.polar, this.pose?.theta ?? this.theta);
    }
    this.look = id;
  }

  pick(pointer: Vector2, camera: PerspectiveCamera, width: number, height: number) {
    if (this.playing) return null;
    return this.field.pick(this.raycaster, pointer, camera, width, height);
  }

  /** 사용자가 직접 돌리기 시작하면 진행 중이던 카메라 이동을 멈춥니다. */
  release() {
    if (!this.playing && this.focus === null) this.pose = null;
  }

  update(delta: number, camera: PerspectiveCamera, controls: { update: () => unknown } | null, height: number, dpr: number, frame: Frame) {
    const dt = Math.min(delta, 0.1);
    const s = this.shared;
    s.uTime.value += dt;
    s.uPixel.value = (Math.min(height, 1100) / 844) * dpr;

    const showing = frame.show !== null;
    if (showing && !this.playing) {
      this.pose = new Spherical(view.distance, view.polar, 0);
      this.newYear.begin(this.field.origins(), 12);
    }
    this.playing = showing;
    if (frame.show !== null) {
      const now = stage(frame.show);
      s.uDawn.value = now.dawn;
      s.uLift.value = this.calm ? 0 : now.lift;
      s.uArrive.value = now.arrive;
      s.uReturning.value = !this.calm && now.returning ? 1 : 0;
      s.uFlash.value = this.newYear.update(frame.show, now.gather, now.dissolve);
      s.uBright.value = 1 - smooth(6, 11, frame.show);
    } else {
      const ease = this.started ? 1 - Math.exp(-dt * 2.6) : 1;
      s.uDawn.value += (frame.dawn - s.uDawn.value) * ease;
      s.uBright.value += (frame.bright - s.uBright.value) * (this.started ? 1 - Math.exp(-dt * 9) : 1);
      s.uFlash.value = this.newYear.update(null, 0, 0);
      s.uLift.value += (0 - s.uLift.value) * ease;
      s.uArrive.value += (1 - s.uArrive.value) * ease;
      if (s.uArrive.value > 0.999) s.uReturning.value = 0;
    }
    s.uDim.value += (frame.dim - s.uDim.value) * (this.started ? 1 - Math.exp(-dt * 6) : 1);
    this.started = true;

    this.moveCamera(dt, camera, controls);
    if (showing || this.aspect !== camera.aspect) {
      this.aspect = camera.aspect;
      const half = Math.tan(MathUtils.degToRad(view.fov / 2)) * camera.aspect;
      this.newYear.fit(
        this.front(new Spherical(view.distance, view.polar, 0), 20, 2.6),
        Math.min(half * 40 * 0.84, 15),
        Math.min(half * 44 * 0.85, 34),
      );
    }
    this.field.update(dt, camera);
  }

  /** 지금 장면을 세로 이미지로 그립니다. 그린 직후 같은 작업 안에서 복사하므로 빈 이미지가 되지 않습니다. */
  capture(gl: WebGLRenderer, scene: Scene, camera: PerspectiveCamera, width: number, height: number) {
    const size = gl.getSize(new Vector2());
    const dpr = gl.getPixelRatio();
    const { aspect } = camera;
    const pixel = this.shared.uPixel.value;
    const dim = this.shared.uDim.value;
    const output = document.createElement("canvas");
    output.width = width;
    output.height = height;
    try {
      gl.setPixelRatio(1);
      gl.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      this.shared.uPixel.value = height / 844;
      this.shared.uDim.value = 1;
      gl.render(scene, camera);
      output.getContext("2d")!.drawImage(gl.domElement, 0, 0);
    } finally {
      gl.setPixelRatio(dpr);
      gl.setSize(size.x, size.y, false);
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      this.shared.uPixel.value = pixel;
      this.shared.uDim.value = dim;
      gl.render(scene, camera);
    }
    return output;
  }

  dispose() {
    this.field.dispose();
  }

  private turnTo(id: number) {
    const position = this.field.position(id);
    this.pose = new Spherical(view.distance, view.polar, position ? facing(position) : 0);
  }

  /** 주어진 시점에서 앞쪽 distance, 화면 위쪽 rise만큼 떨어진 자리입니다. */
  private front(pose: Spherical, distance: number, rise: number) {
    const from = new Vector3().setFromSpherical(pose).add(target);
    forward.copy(target).sub(from).normalize();
    const right = new Vector3().crossVectors(forward, new Vector3(0, 1, 0)).normalize();
    const up = new Vector3().crossVectors(right, forward);
    return from.addScaledVector(forward, distance).addScaledVector(up, rise);
  }

  private moveCamera(dt: number, camera: PerspectiveCamera, controls: { update: () => unknown } | null) {
    if (this.pose) {
      const now = new Spherical().setFromVector3(camera.position.clone().sub(target));
      const ease = 1 - Math.exp(-dt * 4.2);
      now.radius += (this.pose.radius - now.radius) * ease;
      now.phi += (this.pose.phi - now.phi) * ease;
      now.theta += (this.pose.theta - now.theta) * ease;
      camera.position.setFromSpherical(now).add(target);
      const left = Math.abs(this.pose.theta - now.theta) + Math.abs(this.pose.phi - now.phi) + Math.abs(this.pose.radius - now.radius);
      if (left < 0.002 && !this.playing && this.focus === null) this.pose = null;
    }
    controls?.update();
    this.theta = Math.atan2(camera.position.x, camera.position.z);
    camera.lookAt(target);
    const distance = camera.position.distanceTo(target);
    // 거리만 바꾸면 먼 풍등이 거의 커지지 않아서 화각도 함께 조절합니다.
    const fov = distance < view.distance
      ? MathUtils.mapLinear(distance, view.minDistance, view.distance, 30, view.fov)
      : MathUtils.mapLinear(distance, view.distance, view.maxDistance, view.fov, 68);
    if (Math.abs(camera.fov - fov) > 0.01) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
  }
}
