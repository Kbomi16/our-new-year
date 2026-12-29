"use client";

import { useEffect, useRef } from "react";
import { nicknameMarks } from "../lib/engage";
import { defaultProfile, parseProfile, profileSrc } from "../lib/profiles";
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
            const icon = document.createElement("img");
            icon.alt = "";
            const label = document.createElement("span");
            node.append(icon, label);
            host.append(node);
          }
          const icon = node.querySelector("img");
          const label = node.querySelector("span");
          if (icon instanceof HTMLImageElement) icon.src = profileSrc(parseProfile(mark.profile) ?? defaultProfile);
          if (label instanceof HTMLElement) label.textContent = mark.nickname;
          node.hidden = false;
          node.style.transform = `translate(${mark.x}px, ${mark.y}px)`;
          node.hidden = covered(node);
        }
      }
      frame = requestAnimationFrame(place);
    };
    frame = requestAnimationFrame(place);
    return () => cancelAnimationFrame(frame);
  }, [items, project]);

  return <div ref={root} className="sky-names" aria-hidden="true" />;
}

function covered(node: HTMLElement) {
  const box = node.getBoundingClientRect();
  return [".top", ".bottom", ".recent"].some(selector => {
    const area = document.querySelector(selector)?.getBoundingClientRect();
    return Boolean(area && box.left < area.right && box.right > area.left && box.top < area.bottom && box.bottom > area.top);
  });
}
