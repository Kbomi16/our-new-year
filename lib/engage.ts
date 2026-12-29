/** 최근 참여 표시에 쓸 다른 사람의 별입니다. items는 최신순입니다. */
export function recentOther<T extends { id: number }>(items: T[], mineId?: number) {
  return items.find(item => item.id !== mineId) ?? null;
}

export function recentLabel(nickname: string, createdAt: number, now: number) {
  return now - createdAt <= 10 * 60_000
    ? `방금 ${nickname} 님이 별을 띄웠어요`
    : `가장 최근에는 ${nickname} 님이 별을 띄웠어요`;
}

/** 최근 별 안내는 토스트처럼 이 시간 동안만 가운데에 보여 줍니다. */
export const recentHoldMs = 3600;

/** 화면에 보이는 별의 닉네임과 프로필만 가까운 순으로 모읍니다. */
export function nicknameMarks<T extends { id: number; nickname: string; profile: string }>(
  items: T[],
  project: (id: number) => { x: number; y: number } | null,
  limit = 36,
) {
  const marks: { id: number; nickname: string; profile: string; x: number; y: number }[] = [];
  for (const item of items) {
    const point = project(item.id);
    if (!point) continue;
    marks.push({ id: item.id, nickname: item.nickname, profile: item.profile, x: point.x, y: point.y });
    if (marks.length >= limit) break;
  }
  return marks;
}

type Box = { left: number; top: number; right: number; bottom: number };

function overlaps(a: Box, b: Box, gap = 0) {
  return a.left < b.right + gap && a.right > b.left - gap && a.top < b.bottom + gap && a.bottom > b.top - gap;
}

/** 이름표를 별 위, 안 되면 아래에 두고 겹치거나 잘리면 숨깁니다. */
export function placeNames(
  marks: { id: number; nickname: string; profile: string; x: number; y: number; width: number; height: number }[],
  view: { width: number; height: number; obstacles: Box[]; stars?: { x: number; y: number }[] },
) {
  const placed: { id: number; nickname: string; profile: string; x: number; y: number }[] = [];
  const boxes: Box[] = [];
  for (const mark of marks) {
    const half = mark.width / 2;
    const x = Math.min(view.width - 10 - half, Math.max(10 + half, mark.x));
    const tries = [mark.y - 9 - mark.height / 2, mark.y + 9 + mark.height / 2];
    let chosen: { x: number; y: number; box: Box } | null = null;
    for (const y of tries) {
      const box = { left: x - half, right: x + half, top: y - mark.height / 2, bottom: y + mark.height / 2 };
      if (box.left < 10 || box.right > view.width - 10 || box.top < 0 || box.bottom > view.height) continue;
      if (view.obstacles.some(area => overlaps(box, area))) continue;
      if (boxes.some(area => overlaps(box, area, 5))) continue;
      if (view.stars?.some(star => star.x > box.left && star.x < box.right && star.y > box.top && star.y < box.bottom && Math.hypot(star.x - mark.x, star.y - mark.y) > 1)) continue;
      chosen = { x, y, box };
      break;
    }
    if (!chosen) continue;
    boxes.push(chosen.box);
    placed.push({ id: mark.id, nickname: mark.nickname, profile: mark.profile, x: chosen.x, y: chosen.y });
  }
  return placed;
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
