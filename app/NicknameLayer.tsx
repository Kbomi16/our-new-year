"use client";

import { useEffect, useRef } from "react";
import { nicknameMarks, placeNames } from "../lib/engage";
import { defaultProfile, parseProfile, profileSrc } from "../lib/profiles";
import type { Wish } from "../lib/wishes";

type Sun = { x: number; y: number; radius: number } | null;

export default function NicknameLayer({ items, project, sun, mobile }: {
  items: Wish[];
  project: (id: number) => { x: number; y: number } | null;
  sun: () => Sun;
  mobile: boolean;
}) {
  const root = useRef<HTMLDivElement>(null);
  const nodes = useRef(new Map<number, HTMLElement>());

  useEffect(() => {
    let frame = 0;
    const place = () => {
      const host = root.current;
      if (host) {
        const limit = mobile || innerWidth < 700 ? 8 : 16;
        const marks = nicknameMarks(items, project, limit).map(mark => ({
          ...mark,
          width: Math.min(168, 46 + mark.nickname.length * 12),
          height: 30,
        }));
        const obstacles = [".top", ".bottom", ".recent", ".my-star"].flatMap(selector => {
          const area = document.querySelector(selector)?.getBoundingClientRect();
          return area ? [{ left: area.left, top: area.top, right: area.right, bottom: area.bottom }] : [];
        });
        const disk = sun();
        if (disk) obstacles.push({
          left: disk.x - disk.radius, right: disk.x + disk.radius,
          top: disk.y - disk.radius, bottom: disk.y + disk.radius,
        });
        const stars = items.flatMap(item => {
          const point = project(item.id);
          return point ? [point] : [];
        });
        const placed = placeNames(marks, { width: innerWidth, height: innerHeight, obstacles, stars });
        const seen = new Set(placed.map(mark => mark.id));
        for (const [id, node] of nodes.current) {
          if (!seen.has(id)) {
            node.remove();
            nodes.current.delete(id);
          }
        }
        for (const mark of placed) {
          let node = nodes.current.get(mark.id);
          if (!node) {
            node = document.createElement("span");
            node.className = "sky-name";
            const icon = document.createElement("img");
            icon.alt = "";
            const label = document.createElement("span");
            node.append(icon, label);
            host.append(node);
            nodes.current.set(mark.id, node);
          }
          const icon = node.querySelector("img");
          const label = node.querySelector("span");
          const src = profileSrc(parseProfile(mark.profile) ?? defaultProfile);
          if (icon instanceof HTMLImageElement && icon.getAttribute("src") !== src) icon.src = src;
          if (label instanceof HTMLElement && label.textContent !== mark.nickname) label.textContent = mark.nickname;
          node.style.transform = `translate(${mark.x}px, ${mark.y}px)`;
        }
      }
      frame = requestAnimationFrame(place);
    };
    frame = requestAnimationFrame(place);
    return () => cancelAnimationFrame(frame);
  }, [items, project, sun, mobile]);

  return <div ref={root} className="sky-names" aria-hidden="true" />;
}
