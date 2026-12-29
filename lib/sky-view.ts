import { displayStar } from "./wishes.ts";

/** 저사양 기기는 처음부터 가장 낮은 품질로 그립니다. */
export function skyQuality({ deviceMemory, hardwareConcurrency, saveData }: {
  deviceMemory?: number; hardwareConcurrency?: number; saveData?: boolean;
}) {
  if (saveData || (deviceMemory !== undefined && deviceMemory <= 2) || (hardwareConcurrency !== undefined && hardwareConcurrency <= 2)) return 0;
  return 2;
}

/** 처음 한 번, 최근 별이 많이 보이는 쪽을 고르고 북쪽을 조금 더 봅니다. */
export function openingYaw(items: { azimuth: number; altitude: number; createdAt: number }[]) {
  const recent = [...items].sort((a, b) => b.createdAt - a.createdAt).slice(0, 120);
  let best = 0;
  let bestScore = -Infinity;
  for (let i = 0; i < 24; i++) {
    const yaw = (i / 24) * Math.PI * 2;
    let score = Math.cos(yaw) * 0.45;
    recent.forEach((item, index) => {
      const facing = displayStar(item).azimuth * Math.PI / 180;
      let gap = Math.abs(facing - yaw) % (Math.PI * 2);
      if (gap > Math.PI) gap = Math.PI * 2 - gap;
      if (gap < 0.72) score += (1.4 - index / Math.max(1, recent.length)) * (1 - gap / 0.72);
    });
    if (score > bestScore) {
      bestScore = score;
      best = yaw;
    }
  }
  return best > Math.PI ? best - Math.PI * 2 : best;
}
