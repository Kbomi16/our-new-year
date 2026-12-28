export type ShowKind = "full" | "short";
export type Show = { kind: ShowKind; startedAt: number };

export const durations: Record<ShowKind, number> = { full: 12, short: 5.5 };

const shortMap = [[0, 0], [2.2, 5], [5.5, 12]];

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
    /** 폭죽이 터지는 정도. 해가 떠오르면 잦아듭니다. */
    fireworks: t < 0 ? 0 : 1 - smooth(6.5, 9.5, t),
    /** 밤하늘에서 해돋이 하늘로 바뀐 정도 */
    dawn: smooth(5, 11.5, t),
    /** 산 너머로 해가 떠오른 정도 */
    sun: smooth(5.4, 11.8, t),
    /** 카메라가 해 쪽으로 돌아간 정도 */
    turn: smooth(5, 8.5, t),
  };
}

/** 화면에 보여 줄 연출 단계입니다. */
export function showStep(t: number) {
  return t < 5 ? "midnight" : "sunrise";
}
