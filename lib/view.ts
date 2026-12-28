/** 서버의 자리 계산과 3D 카메라가 함께 쓰는 기본 시점입니다. 호수 수면은 y = 0입니다. */
export const view = {
  targetY: 4.6,
  distance: 6,
  /** 방금 띄운 내 풍등을 바라볼 때의 거리 */
  lookDistance: 4.6,
  minDistance: 3.6,
  maxDistance: 9,
  /** 수평선이 화면의 58% 높이에 오도록 살짝 올려다봅니다. */
  polar: Math.PI / 2 + 0.084,
  minPolar: Math.PI / 2 - 0.13,
  maxPolar: Math.PI / 2 + 0.36,
  maxAzimuth: (70 * Math.PI) / 180,
  fov: 55,
};

export const eye = {
  x: 0,
  y: view.targetY + view.distance * Math.cos(view.polar),
  z: view.distance * Math.sin(view.polar),
};

type Point = { x: number; y: number; z: number };

function clamp(value: number, limit: number) {
  return Math.min(limit, Math.max(-limit, value));
}

/** 풍등을 정면으로 보는 카메라의 좌우 각도입니다. */
export function facing({ x, z }: Point) {
  return clamp(-Math.atan2(x, -z), view.maxAzimuth);
}

/** 방금 띄운 풍등을 볼 때의 각도입니다. 다른 풍등도 함께 보이게 가운데 쪽으로 조금 덜 돌립니다. */
export function lookAzimuth(point: Point) {
  const azimuth = facing(point);
  return azimuth - clamp(azimuth, 0.07);
}

export function lookEye(point: Point): Point {
  const azimuth = lookAzimuth(point);
  const flat = view.lookDistance * Math.sin(view.polar);
  return { x: flat * Math.sin(azimuth), y: view.targetY + view.lookDistance * Math.cos(view.polar), z: flat * Math.cos(azimuth) };
}
