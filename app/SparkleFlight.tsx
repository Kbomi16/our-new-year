"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";

export type Flight = {
  id: number;
  from: { x: number; y: number };
  to: () => { x: number; y: number } | null;
  reduced: boolean;
  onArrive: () => boolean;
  onDone: () => void;
};

function layerHost() {
  return document.querySelector("dialog[open]") ?? document.body;
}

export default function SparkleFlight({ flight, stop }: { flight: Flight | null; stop: number }) {
  const dot = useRef<HTMLSpanElement>(null);
  const host = typeof document === "undefined" ? null : layerHost();

  useEffect(() => {
    const light = dot.current;
    if (!flight || !light || !host) return;
    let frame = 0;
    let gone = false;
    const started = performance.now();

    function place(point: { x: number; y: number }) {
      light!.style.transform = `translate(${point.x}px, ${point.y}px) translate(-50%, -50%)`;
    }

    function finish() {
      if (gone) return;
      gone = true;
      cancelAnimationFrame(frame);
      flight!.onDone();
    }

    function tick(now: number) {
      if (gone) return;
      const calm = flight!.reduced || matchMedia("(prefers-reduced-motion: reduce)").matches;
      const target = flight!.to() ?? flight!.from;
      const lived = now - started;
      if (calm) {
        place(target);
        if (flight!.onArrive()) finish();
        else frame = requestAnimationFrame(tick);
        return;
      }
      if (lived < 100) {
        light!.style.width = light!.style.height = `${12 * (lived / 100)}px`;
        place(flight!.from);
      } else if (lived < 660) {
        const t = (lived - 100) / 560;
        const eased = 1 - Math.pow(1 - t, 3);
        const arc = Math.sin(Math.PI * t) * -48;
        place({
          x: flight!.from.x + (target.x - flight!.from.x) * eased,
          y: flight!.from.y + (target.y - flight!.from.y) * eased + arc,
        });
        light!.style.width = light!.style.height = "12px";
        light!.classList.add("fly");
      } else {
        place(target);
        light!.classList.add("hold");
        if (flight!.onArrive()) {
          finish();
          return;
        }
      }
      frame = requestAnimationFrame(tick);
    }

    frame = requestAnimationFrame(tick);
    return () => {
      gone = true;
      cancelAnimationFrame(frame);
    };
  }, [flight, stop, host]);

  if (!flight || !host) return null;
  return createPortal(
    <div className="sparkle-flight" aria-hidden="true">
      <span ref={dot} />
    </div>,
    host,
  );
}
