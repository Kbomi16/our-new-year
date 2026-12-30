export type PreviewMode = "night" | "count" | "fireworks" | "sunrise" | "day";

const scenes: Record<PreviewMode, { time: string; reset: boolean; showAt?: string; seen: boolean }> = {
  night: { time: "2026-12-31T22:00:00+09:00", reset: false, seen: false },
  count: { time: "2026-12-31T23:59:50+09:00", reset: true, seen: false },
  fireworks: { time: "2027-01-01T00:00:00+09:00", reset: true, showAt: "0.4", seen: false },
  sunrise: { time: "2027-01-01T00:00:09+09:00", reset: true, showAt: "9", seen: false },
  day: { time: "2027-01-01T09:00:00+09:00", reset: false, seen: true },
};

export const previewScenes: { mode: PreviewMode; label: string; hint: string }[] = [
  { mode: "night", label: "밤", hint: "새해 전 밤하늘" },
  { mode: "count", label: "카운트다운", hint: "마지막 10초" },
  { mode: "fireworks", label: "폭죽", hint: "0시 폭죽" },
  { mode: "sunrise", label: "해돋이", hint: "해가 뜨는 장면" },
  { mode: "day", label: "낮", hint: "해가 뜬 뒤의 하늘" },
];

export function previewMode(value: string | null): PreviewMode {
  if (value === "full" || value === "short") return "count";
  if (value === "after") return "day";
  return value === "night" || value === "fireworks" || value === "sunrise" || value === "day" ? value : "count";
}

/** 관리자 미리보기에서 쓸 테스트 시각입니다. 실제 방문 기록과 따로 저장합니다. */
export function previewSearch(mode: string | null) {
  const scene = scenes[previewMode(mode)];
  const time = `testTime=${encodeURIComponent(scene.time)}`;
  const parts = [scene.reset ? "testReset=1" : "", time, scene.showAt ? `showAt=${scene.showAt}` : ""];
  return parts.filter(Boolean).join("&");
}

export function previewHref(mode: PreviewMode) {
  return `/admin/show?mode=${mode}`;
}

export function previewSeen(mode: string | null) {
  return scenes[previewMode(mode)].seen;
}

export const previewSeenKey = "wish-sky:newyear-2027:seen:test";
