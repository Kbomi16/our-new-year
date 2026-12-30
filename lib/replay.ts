import { newYear } from "./clock.ts";

export type ReplayScene = "night" | "count" | "fireworks" | "sunrise" | "day";

export const replayScenes: { id: ReplayScene; label: string }[] = [
  { id: "night", label: "밤" },
  { id: "count", label: "카운트다운" },
  { id: "fireworks", label: "폭죽" },
  { id: "sunrise", label: "해돋이" },
  { id: "day", label: "낮" },
];

export function canReplay(now: number) {
  return now >= newYear;
}

export function replayStart(scene: ReplayScene) {
  if (scene === "night") return { kind: "hold" as const, dawn: 0 };
  if (scene === "day") return { kind: "hold" as const, dawn: 1 };
  if (scene === "count") return { kind: "count" as const, lead: 10 };
  if (scene === "fireworks") return { kind: "show" as const, at: 0.4 };
  return { kind: "show" as const, at: 9 };
}
