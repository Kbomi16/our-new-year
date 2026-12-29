import { profiles } from "./profiles.ts";
import { chooseStar } from "./stars.ts";
import type { Wish } from "./wishes.ts";
import type { SkySource } from "./store.ts";

/** 개발 환경의 성능 확인용 별입니다. 메모리에만 있고 DB에 저장하지 않습니다. */
export function fakeWishes(count: number): Wish[] {
  const items: Wish[] = [];
  for (let id = 1; id <= count; id++) {
    const recent = items.slice(-80);
    items.push({
      id,
      nickname: `가상 ${id}`,
      memo: "성능 확인용 가상 소원이에요. 저장되지 않아요.",
      profile: profiles[id % profiles.length].id,
      createdAt: Date.parse("2026-12-28T00:00:00+09:00") + id * 1000,
      sparkleCount: 0,
      ...chooseStar(`fake-${id}`, id - 1, recent),
    });
  }
  return items.reverse();
}

export function fakeSource(count: number): SkySource {
  const items = fakeWishes(count);
  return {
    page: async (before, size) => ({
      items: items.filter(item => before === null || item.id < before).slice(0, size),
      total: items.length,
    }),
    byIds: async ids => items.filter(item => ids.includes(item.id)),
  };
}
