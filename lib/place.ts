import type { Position } from "./lanterns.ts";
import { seeded } from "./random.ts";
import { eye, lookEye } from "./view.ts";

const rad = Math.PI / 180;
const candidates = 40;

/** 처음 몇 개는 첫 화면 안에 모으고, 풍등이 늘수록 좌우로 넓게 폅니다. */
export function spreadDegrees(count: number) {
  return Math.min(95, 11 + Math.max(0, count) * 0.5);
}

function propose(random: () => number, count: number): Position {
  // 몇 개는 시안처럼 화면 가장자리에 크게 걸치도록 가까이 둡니다.
  const close = random() < 0.14;
  const side = random() < 0.5 ? -1 : 1;
  const azimuth = close
    ? side * (11 + random() * 20) * rad
    : (random() * 2 - 1) * spreadDegrees(count) * rad;
  const distance = close ? 9 + random() * 4 : 15 + 33 * random() ** 0.8;
  const elevation = (close ? 1 + 19 * random() : 0.5 + 23 * random() ** 1.2) * rad;
  return {
    x: eye.x + Math.sin(azimuth) * distance,
    y: Math.max(1.7, eye.y + distance * Math.tan(elevation)),
    z: eye.z - Math.cos(azimuth) * distance,
  };
}

/** from에서 볼 때 두 풍등이 얼마나 떨어져 보이는지 풍등 크기 단위로 잽니다. 기본은 첫 시점입니다. */
export function separation(a: Position, b: Position, from: Position = eye) {
  const ax = a.x - from.x, ay = a.y - from.y, az = a.z - from.z;
  const bx = b.x - from.x, by = b.y - from.y, bz = b.z - from.z;
  const al = Math.hypot(ax, ay, az), bl = Math.hypot(bx, by, bz);
  const cos = (ax * bx + ay * by + az * bz) / (al * bl);
  const angle = Math.acos(Math.min(1, Math.max(-1, cos)));
  return angle / (1.1 / al + 1.1 / bl);
}

/**
 * 브라우저마다 고유한 키로 후보 자리를 뽑고, 최근 풍등과 가장 멀리 떨어진 곳을 고릅니다.
 * 띄운 직후 내 풍등을 바라보는 시점에서도 다른 풍등에 가려지지 않는지 함께 봅니다.
 * 키가 다르면 후보도 달라서 동시에 등록해도 같은 자리에 겹치지 않습니다.
 */
export function choosePlace(key: string, count: number, taken: Position[]): Position {
  const random = seeded(key);
  let best = propose(random, count);
  let bestGap = -1;
  for (let i = 0; i < candidates; i++) {
    const candidate = i ? propose(random, count) : best;
    const look = lookEye(candidate);
    let gap = Infinity;
    for (const other of taken) gap = Math.min(gap, separation(candidate, other), separation(candidate, other, look));
    if (gap > bestGap) {
      best = candidate;
      bestGap = gap;
    }
  }
  const round = (value: number) => Math.round(value * 1000) / 1000;
  return { x: round(best.x), y: round(best.y), z: round(best.z) };
}
