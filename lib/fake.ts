import { colors, type Color, type Lantern } from "./lanterns.ts";
import { choosePlace } from "./place.ts";
import { seeded } from "./random.ts";
import type { SkySource } from "./store.ts";

/** 개발 환경의 성능 확인용 풍등입니다. 메모리에만 있고 DB에 저장하지 않습니다. */
export function fakeLanterns(count: number): Lantern[] {
  const random = seeded("fake");
  const palette = Object.keys(colors) as Color[];
  const items: Lantern[] = [];
  for (let id = 1; id <= count; id++) {
    const recent = items.slice(-60).map(item => item.position);
    items.push({
      id,
      color: random() < 0.55 ? "gold" : palette[Math.floor(random() * palette.length)],
      nickname: `가상 ${id}`,
      memo: "성능 확인용 가상 소원이에요. 저장되지 않아요.",
      createdAt: Date.parse("2026-12-28T00:00:00+09:00") + id * 1000,
      position: choosePlace(`fake-${id}`, id - 1, recent),
    });
  }
  return items.reverse();
}

export function fakeSource(count: number): SkySource {
  const items = fakeLanterns(count);
  return {
    page: async (before, size) => ({
      items: items.filter(item => before === null || item.id < before).slice(0, size),
      total: items.length,
    }),
    byIds: async ids => items.filter(item => ids.includes(item.id)),
  };
}
