import { seeded } from "./random.ts";
import type { Star, Tint } from "./wishes.ts";

const golden = 137.507764;
const candidates = 24;
/** 처음 이만큼은 첫 화면 방향에 둡니다. */
const firstScreen = 14;

const rad = Math.PI / 180;

function direction({ azimuth, altitude }: Star) {
  const a = azimuth * rad, h = altitude * rad;
  return [Math.cos(h) * Math.sin(a), Math.sin(h), -Math.cos(h) * Math.cos(a)];
}

/** 두 별이 하늘에서 몇 도 떨어져 보이는지입니다. */
export function angleBetween(a: Star, b: Star) {
  const [ax, ay, az] = direction(a), [bx, by, bz] = direction(b);
  return Math.acos(Math.min(1, Math.max(-1, ax * bx + ay * by + az * bz))) / rad;
}

function look(random: () => number) {
  const roll = random();
  const tint: Tint = roll < 0.68 ? "white" : roll < 0.86 ? "warm" : "blue";
  const bright = random() < 0.12;
  return {
    size: bright ? 1.7 + random() * 0.9 : 0.55 + random() ** 1.6 * 0.85,
    brightness: bright ? 0.85 + random() * 0.15 : 0.42 + random() * 0.38,
    twinkleSeed: Math.floor(random() * 2_147_483_647),
    tint,
  };
}

/**
 * 브라우저마다 고유한 키로 자리를 정합니다. 황금각으로 방위각을 돌려 360도에 고르게 퍼뜨리고,
 * 후보 가운데 이미 뜬 별과 가장 멀리 떨어진 곳을 골라 동시에 등록해도 겹침을 줄입니다.
 */
export function chooseStar(key: string, count: number, taken: Star[]): Star {
  const random = seeded(key);
  let best: Star | null = null;
  let bestGap = -1;
  for (let i = 0; i < candidates; i++) {
    const turn = count * golden + random() * 360;
    const candidate: Star = {
      azimuth: count < firstScreen ? (turn % 40 + 360 - 20) % 360 : turn % 360,
      altitude: count < firstScreen ? 16 + 24 * random() : 15 + 55 * random() ** 1.15,
      ...look(random),
    };
    let gap = Infinity;
    for (const other of taken) gap = Math.min(gap, angleBetween(candidate, other));
    if (gap > bestGap) {
      best = candidate;
      bestGap = gap;
    }
  }
  const star = best!;
  const round = (value: number) => Math.round(value * 1000) / 1000;
  return {
    ...star,
    azimuth: round(star.azimuth) % 360,
    altitude: Math.min(80, Math.max(15, round(star.altitude))),
    size: round(star.size),
    brightness: round(star.brightness),
  };
}
