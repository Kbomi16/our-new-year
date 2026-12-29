"use client";

import { useEffect, useRef } from "react";
import { nicknameMarks } from "../lib/engage";
import type { Wish } from "../lib/wishes";

export default function NicknameLayer({ items, project }: {
  items: Wish[];
  project: (id: number) => { x: number; y: number } | null;
}) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let frame = 0;
    const place = () => {
      const host = root.current;
      if (host) {
        const marks = nicknameMarks(items, project);
        const seen = new Set(marks.map(mark => String(mark.id)));
        for (const node of [...host.children]) {
          if (node instanceof HTMLElement && !seen.has(node.dataset.id ?? "")) node.remove();
        }
        for (const mark of marks) {
          const found = host.querySelector(`[data-id="${mark.id}"]`);
          const node = found instanceof HTMLElement ? found : document.createElement("span");
          if (!(found instanceof HTMLElement)) {
            node.dataset.id = String(mark.id);
            node.className = "sky-name";
            host.append(node);
          }
          node.textContent = mark.nickname;
          node.style.transform = `translate(${mark.x}px, ${mark.y}px)`;
        }
      }
      frame = requestAnimationFrame(place);
    };
    frame = requestAnimationFrame(place);
    return () => cancelAnimationFrame(frame);
  }, [items, project]);

  return <div ref={root} className="sky-names" aria-hidden="true" />;
}
