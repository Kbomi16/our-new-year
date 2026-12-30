import { seeded } from "./random.ts";

export type FireworkBurst = {
  at: number;
  azimuth: number;
  altitude: number;
  color: number[];
  count: number;
  seed: number;
  trail: number;
};

const palette = [
  [1, 0.82, 0.42],
  [1, 0.96, 0.88],
  [0.78, 0.68, 1],
  [1, 0.62, 0.48],
  [0.62, 0.82, 1],
  [1, 0.74, 0.86],
];

/** 연출 시각에 맞춰 폭죽 자리와 색을 정합니다. 같은 방향이면 같은 순서로 터집니다. */
export function fireworkPlan(mobile: boolean, facing: number): FireworkBurst[] {
  const random = seeded(`fireworks-${Math.round(facing * 10)}`);
  const base = mobile ? 96 : 150;
  const bursts: FireworkBurst[] = [];
  for (let i = 0; i < 28; i++) {
    const finale = i >= 24;
    const at = finale ? 4.15 + (i - 24) * 0.28 + random() * 0.08 : 0.12 + i * 0.16 + random() * 0.06;
    bursts.push({
      at,
      azimuth: facing + (random() - 0.5) * (finale ? 0.9 : 0.62),
      altitude: finale ? 0.34 + random() * 0.28 : 0.22 + random() * 0.42,
      color: palette[Math.floor(random() * palette.length)],
      count: finale ? Math.round(base * 1.45) : base,
      seed: random(),
      trail: finale ? 22 : 16,
    });
  }
  return bursts;
}
