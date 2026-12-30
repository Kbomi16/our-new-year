export type PreviewMode = "full" | "short" | "after";

const times: Record<PreviewMode, string> = {
  full: "2026-12-31T23:59:50+09:00",
  short: "2027-01-01T00:00:10+09:00",
  after: "2027-01-01T09:00:00+09:00",
};

export function previewMode(value: string | null): PreviewMode {
  return value === "short" || value === "after" ? value : "full";
}

/** 관리자 미리보기에서 쓸 테스트 시각입니다. 실제 방문 기록과 따로 저장합니다. */
export function previewSearch(mode: string | null) {
  const kind = previewMode(mode);
  const time = `testTime=${encodeURIComponent(times[kind])}`;
  return kind === "after" ? time : `testReset=1&${time}`;
}

export function previewHref(mode: PreviewMode) {
  return `/admin/show?mode=${mode}`;
}

export const previewSeenKey = "wish-sky:newyear-2027:seen:test";
