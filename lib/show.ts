export type ShowKind = "full" | "short";
export type Show = { kind: ShowKind; startedAt: number };

export const durations: Record<ShowKind, number> = { full: 12, short: 4.8 };

const shortMap = [[0, 0], [1.6, 4], [3.2, 7.8], [4.8, 12]];

/** 짧은 버전의 시각을 전체 타임라인의 시각으로 옮겨서 같은 연출을 빠르게 재생합니다. */
export function timelineTime(kind: ShowKind, elapsed: number) {
  const t = Math.min(durations[kind], Math.max(0, elapsed));
  if (kind === "full") return t;
  for (let i = 1; i < shortMap.length; i++) {
    const [x0, y0] = shortMap[i - 1];
    const [x1, y1] = shortMap[i];
    if (t <= x1) return y0 + ((t - x0) / (x1 - x0)) * (y1 - y0);
  }
  return durations.full;
}

export function smooth(from: number, to: number, value: number) {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

/** 전체 타임라인의 한 순간을 장면 값으로 바꿉니다. 모든 값은 0에서 1 사이입니다. */
export function stage(t: number) {
  return {
    /** 제자리에서 하늘 위로 떠오른 정도 */
    lift: Math.min(1, Math.max(0, t / 4.2)) ** 2.2,
    /** 호수 아래에서 다시 제자리로 떠오른 정도 */
    arrive: smooth(8, 11.8, t),
    returning: t >= 7.8,
    /** 흩어진 불빛이 2027로 모인 정도 */
    gather: smooth(3.6, 5.4, t),
    dissolve: smooth(7.4, 9.4, t),
    dawn: smooth(7.8, 12, t),
  };
}
