"use client";

import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { PerspectiveCamera } from "three";
import type { Wish } from "../../lib/wishes";
import { skyQuality } from "../../lib/sky-view";
import { defaultFov, eyeHeight, pitch, SkyScene, type Frame } from "./scene";

export type SkyHandle = {
  capture: (width: number, height: number) => HTMLCanvasElement | null;
  /** 내 별 말풍선 위치. 매 프레임 DOM에 직접 씁니다. */
  project: (id: number) => { x: number; y: number } | null;
  canvas: () => HTMLCanvasElement | null;
  rise: (id: number) => void;
  face: (id: number) => void;
  spotlight: (id: number | null, turn: boolean) => void;
  flash: (id: number) => void;
  moved: () => boolean;
  sun: () => { x: number; y: number; radius: number } | null;
};

export type SkyProps = {
  items: Wish[];
  ready: boolean;
  focus: number | null;
  /** 시트나 연출 때문에 조작을 막을지 */
  locked: boolean;
  frame: () => Frame;
  onOpen: (id: number) => void;
  onReady: () => void;
  quality?: number;
  handle: Ref<SkyHandle>;
};

const tapSlop = 8;

function pixelRatio(quality: number, mobile: boolean) {
  if (quality <= 0) return 1;
  if (quality === 1) return Math.min(devicePixelRatio, 1.25);
  return Math.min(devicePixelRatio, mobile ? 1.5 : 2);
}

function World({ items, ready, focus, locked, frame, onOpen, onReady, quality, handle, mobile, calm, setDpr }: SkyProps & {
  mobile: boolean; calm: boolean; setDpr: (dpr: number) => void;
}) {
  const [world] = useState(() => new SkyScene(mobile, calm));
  const gl = useThree(state => state.gl);
  const scene = useThree(state => state.scene);
  const camera = useThree(state => state.camera) as PerspectiveCamera;
  const size = useThree(state => state.size);
  const loaded = useRef(false);
  const level = useRef({ quality: quality ?? 2, seconds: 0, frames: 0, warm: 0 });

  useEffect(() => () => world.dispose(), [world]);

  useEffect(() => {
    world.sync(items, loaded.current);
    if (ready) loaded.current = true;
  }, [world, items, ready]);

  useEffect(() => { world.setFocus(focus); }, [world, focus]);
  useEffect(() => {
    const next = quality ?? level.current.quality;
    level.current.quality = next;
    world.setQuality(next);
    if (quality !== undefined) {
      setDpr(pixelRatio(quality, mobile));
    }
  }, [world, quality, setDpr, mobile]);
  useEffect(() => { onReady(); }, [onReady]);

  useImperativeHandle(handle, () => ({
    capture: (width, height) => world.capture(gl, scene, camera, width, height),
    project: id => world.project(id, camera, size.width, size.height),
    canvas: () => gl.domElement,
    rise: id => world.rise(id),
    face: id => world.face(id),
    spotlight: (id, turn) => world.spotlight(id, turn),
    flash: id => world.flash(id),
    moved: () => world.moved,
    sun: () => world.sunScreen(camera, size.width, size.height),
  }), [world, gl, scene, camera, size]);

  useEffect(() => {
    const canvas = gl.domElement;
    const pointers = new Map<number, { x: number; y: number }>();
    let start: { x: number; y: number; moved: boolean } | null = null;
    let tapped = false;
    let pinch = 0;
    let last = { x: 0, y: 0, t: 0 };
    let velocity = { yaw: 0, tilt: 0 };
    function down(event: PointerEvent) {
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      world.touch();
      if (pointers.size > 1) {
        if (start) start.moved = true;
        const [a, b] = [...pointers.values()];
        pinch = Math.hypot(a.x - b.x, a.y - b.y);
      } else if (event.button === 0) {
        start = { x: event.clientX, y: event.clientY, moved: false };
        last = { x: event.clientX, y: event.clientY, t: event.timeStamp };
        velocity = { yaw: 0, tilt: 0 };
      }
    }
    function move(event: PointerEvent) {
      const previous = pointers.get(event.pointerId);
      if (!previous) return;
      const dx = event.clientX - previous.x, dy = event.clientY - previous.y;
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > tapSlop) {
        start.moved = true;
        world.markMoved();
      }
      if (locked) return;
      if (pointers.size === 1 && start?.moved) {
        // 민 방향으로 하늘이 따라오도록 고개를 돌립니다.
        const scale = camera.fov * Math.PI / 180 / canvas.clientHeight;
        world.yaw -= dx * scale;
        world.tilt = Math.min(pitch.max, Math.max(pitch.min, world.tilt + dy * scale));
        const dt = Math.max(8, event.timeStamp - last.t) / 1000;
        velocity = { yaw: -dx * scale / dt, tilt: dy * scale / dt };
        last = { x: event.clientX, y: event.clientY, t: event.timeStamp };
      } else if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        const gap = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch) camera.fov = Math.min(74, Math.max(46, camera.fov * pinch / gap));
        pinch = gap;
      }
    }
    function up(event: PointerEvent) {
      pointers.delete(event.pointerId);
      if (pointers.size) return;
      tapped = Boolean(start && !start.moved && event.type === "pointerup");
      if (start?.moved && event.type === "pointerup" && !locked) world.fling(velocity.yaw, velocity.tilt);
      start = null;
    }
    // pointerup에서 시트를 열면 뒤따라오는 click이 시트 바깥을 누른 것이 되어 바로 닫힙니다.
    function click(event: MouseEvent) {
      if (!tapped || locked) return;
      tapped = false;
      const box = canvas.getBoundingClientRect();
      const id = world.pick(camera, event.clientX - box.left, event.clientY - box.top, box.width, box.height);
      if (id !== null) onOpen(id);
    }
    function wheel(event: WheelEvent) {
      world.touch();
      if (!locked) camera.fov = Math.min(74, Math.max(46, camera.fov + event.deltaY * 0.02));
    }
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);
    canvas.addEventListener("click", click);
    canvas.addEventListener("wheel", wheel, { passive: true });
    return () => {
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
      canvas.removeEventListener("click", click);
      canvas.removeEventListener("wheel", wheel);
    };
  }, [world, gl, camera, locked, onOpen]);

  useFrame((state, delta) => {
    world.update(delta, camera, state.size.height, state.viewport.dpr, frame(), !locked);
    const now = level.current;
    if (quality !== undefined) {
      if (now.quality !== quality) {
        now.quality = quality;
        world.setQuality(quality);
        setDpr(pixelRatio(quality, mobile));
      }
      return;
    }
    if (now.quality === 0) return;
    const step = Math.min(delta, 1);
    now.warm += step;
    if (now.warm < 2.5) return;
    now.seconds += step;
    now.frames += 1;
    if (now.seconds < 2) return;
    if (now.frames / now.seconds < 40) {
      now.quality -= 1;
      world.setQuality(now.quality);
      setDpr(pixelRatio(now.quality, mobile));
      now.warm = 0;
    }
    now.seconds = now.frames = 0;
  });

  return <primitive object={world.group} />;
}

export default function SkyCanvas(props: SkyProps) {
  const [device] = useState(() => {
    const mobile = matchMedia("(pointer: coarse)").matches || Math.min(innerWidth, innerHeight) < 600;
    const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
    const low = skyQuality({
      deviceMemory: nav.deviceMemory,
      hardwareConcurrency: navigator.hardwareConcurrency,
      saveData: nav.connection?.saveData,
    }) === 0;
    return {
      mobile,
      calm: matchMedia("(prefers-reduced-motion: reduce)").matches,
      low,
      dpr: low ? 1 : Math.min(devicePixelRatio, mobile ? 1.5 : 2),
    };
  });
  const [dpr, setDpr] = useState(device.dpr);
  const [qualityStart] = useState(device.low ? 0 : 2);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const update = () => setHidden(document.hidden);
    update();
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);

  return (
    <Canvas flat linear dpr={dpr} frameloop={hidden ? "never" : "always"}
      camera={{ position: [0, eyeHeight, 0], fov: defaultFov, near: 0.1, far: 2000 }}
      gl={{ antialias: !device.low, alpha: false, powerPreference: "high-performance" }}>
      <World {...props} quality={props.quality ?? (device.low ? qualityStart : props.quality)} mobile={device.mobile} calm={device.calm} setDpr={setDpr} />
    </Canvas>
  );
}
