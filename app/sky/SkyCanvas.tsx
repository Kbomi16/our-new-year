"use client";

import { useEffect, useImperativeHandle, useRef, useState, type ComponentRef, type Ref } from "react";
import { OrbitControls } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { PerspectiveCamera, TOUCH, Vector2 } from "three";
import type { Lantern } from "../../lib/lanterns";
import { eye, view } from "../../lib/view";
import { SkyScene, type Frame } from "./scene";

export type SkyHandle = { capture: (width: number, height: number) => HTMLCanvasElement | null };

export type SkyProps = {
  items: Lantern[];
  ready: boolean;
  mine?: number;
  /** 가까이 데려와 강조할 풍등 */
  focus: number | null;
  /** 카메라만 돌려 바라볼 풍등 */
  look: number | null;
  /** 시트나 연출 때문에 조작을 막을지 */
  locked: boolean;
  frame: () => Frame;
  onOpen: (id: number) => void;
  onReady: () => void;
  /** 테스트에서만 쓰는 고정 품질 */
  quality?: number;
  handle: Ref<SkyHandle>;
};

const tapSlop = 8;

function World({ items, ready, mine, focus, look, locked, frame, onOpen, onReady, quality, handle, mobile, calm, setDpr }: SkyProps & {
  mobile: boolean; calm: boolean; setDpr: (dpr: number) => void;
}) {
  const [world] = useState(() => new SkyScene(mobile, calm));
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
  const gl = useThree(state => state.gl);
  const scene = useThree(state => state.scene);
  const camera = useThree(state => state.camera) as PerspectiveCamera;
  const loaded = useRef(false);
  const level = useRef({ quality: quality ?? 2, seconds: 0, frames: 0, warm: 0 });

  useEffect(() => () => world.dispose(), [world]);

  useEffect(() => {
    world.sync(items, mine, loaded.current);
    if (ready) loaded.current = true;
  }, [world, items, mine, ready]);

  useEffect(() => { world.setFocus(focus); }, [world, focus]);
  useEffect(() => { world.setLook(look); }, [world, look]);
  useEffect(() => { world.setQuality(level.current.quality); }, [world]);
  useEffect(() => { onReady(); }, [onReady]);

  useImperativeHandle(handle, () => ({
    capture: (width, height) => world.capture(gl, scene, camera, width, height),
  }), [world, gl, scene, camera]);

  useEffect(() => {
    const canvas = gl.domElement;
    const pointers = new Set<number>();
    let start: { x: number; y: number; moved: boolean } | null = null;
    let tapped = false;
    function down(event: PointerEvent) {
      pointers.add(event.pointerId);
      if (!locked) world.release();
      if (pointers.size > 1) {
        if (start) start.moved = true;
      } else if (event.button === 0) {
        start = { x: event.clientX, y: event.clientY, moved: false };
      }
    }
    function move(event: PointerEvent) {
      if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > tapSlop) start.moved = true;
    }
    function up(event: PointerEvent) {
      pointers.delete(event.pointerId);
      if (pointers.size) return;
      tapped = Boolean(start && !start.moved && event.type === "pointerup");
      start = null;
    }
    // pointerup에서 시트를 열면 뒤따라오는 click이 시트 바깥을 누른 것이 되어 바로 닫힙니다.
    function click(event: MouseEvent) {
      if (!tapped || locked) return;
      tapped = false;
      const box = canvas.getBoundingClientRect();
      const pointer = new Vector2(
        ((event.clientX - box.left) / box.width) * 2 - 1,
        1 - ((event.clientY - box.top) / box.height) * 2,
      );
      const id = world.pick(pointer, camera, box.width, box.height);
      if (id !== null) onOpen(id);
    }
    function wheel() {
      if (!locked) world.release();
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
    world.update(delta, camera, controls.current, state.size.height, state.viewport.dpr, frame());
    const now = level.current;
    if (quality !== undefined || now.quality === 0 || delta > 0.5) return;
    now.warm += delta;
    if (now.warm < 2.5) return;
    now.seconds += delta;
    now.frames += 1;
    if (now.seconds < 2) return;
    // 프레임이 낮으면 해상도, 반사, 빛 번짐 순서로 줄입니다.
    if (now.frames / now.seconds < 40) {
      now.quality -= 1;
      world.setQuality(now.quality);
      setDpr(1);
      now.warm = 0;
    }
    now.seconds = now.frames = 0;
  });

  return (
    <>
      <primitive object={world.group} />
      <OrbitControls ref={controls} enabled={!locked} target={[0, view.targetY, 0]}
        enablePan={false} enableDamping dampingFactor={0.07} rotateSpeed={-0.32} zoomSpeed={0.7}
        minDistance={view.minDistance} maxDistance={view.maxDistance}
        minAzimuthAngle={-view.maxAzimuth} maxAzimuthAngle={view.maxAzimuth}
        minPolarAngle={view.minPolar} maxPolarAngle={view.maxPolar}
        touches={{ ONE: TOUCH.ROTATE, TWO: TOUCH.DOLLY_PAN }} />
    </>
  );
}

export default function SkyCanvas(props: SkyProps) {
  const [device] = useState(() => {
    const mobile = matchMedia("(pointer: coarse)").matches || Math.min(innerWidth, innerHeight) < 600;
    return {
      mobile,
      calm: matchMedia("(prefers-reduced-motion: reduce)").matches,
      dpr: Math.min(devicePixelRatio, mobile ? 1.5 : 2),
    };
  });
  const [dpr, setDpr] = useState(device.dpr);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const update = () => setHidden(document.hidden);
    update();
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);

  return (
    <Canvas flat linear dpr={dpr} frameloop={hidden ? "never" : "always"}
      camera={{ position: [eye.x, eye.y, eye.z], fov: view.fov, near: 0.1, far: 700 }}
      gl={{ antialias: true, alpha: false, powerPreference: "high-performance" }}>
      <World {...props} mobile={device.mobile} calm={device.calm} setDpr={setDpr} />
    </Canvas>
  );
}
