/** 최근 참여 표시에 쓸 다른 사람의 별입니다. items는 최신순입니다. */
export function recentOther<T extends { id: number }>(items: T[], mineId?: number) {
  return items.find(item => item.id !== mineId) ?? null;
}

export function recentLabel(nickname: string, createdAt: number, now: number) {
  return now - createdAt <= 10 * 60_000
    ? `방금 ${nickname} 님이 별을 띄웠어요`
    : `가장 최근에는 ${nickname} 님이 별을 띄웠어요`;
}

/** 반짝 1개부터 차이가 보이게 하고, 크기는 최대 1.8배로 둡니다. */
export function sparkleScale(count: number) {
  if (count <= 0) return 1;
  const level = Math.min(1, Math.log(1 + count) / Math.log(21));
  return Math.min(1.8, Math.max(1.15, 1 + 0.8 * level));
}

export function sparkleLevel(count: number) {
  return Math.min(1, Math.log(1 + Math.max(0, count)) / Math.log(21));
}
