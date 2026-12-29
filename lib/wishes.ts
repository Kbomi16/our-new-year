export const tints = ["white", "warm", "blue"] as const;

export type Tint = (typeof tints)[number];
export type Draft = { nickname: string; memo: string };
export type Star = { azimuth: number; altitude: number; size: number; brightness: number; twinkleSeed: number; tint: Tint };
export type Wish = Draft & Star & { id: number; createdAt: number; sparkleCount: number };
export type WishPage = { items: Wish[]; total: number };

export type WishRow = {
  id: number;
  nickname: string;
  memo: string;
  azimuth: number;
  altitude: number;
  size: number;
  brightness: number;
  twinkle_seed: number;
  tint: Tint;
  created_at: string;
  sparkle_count?: number | null;
};

export const publicColumns = "id, nickname, memo, azimuth, altitude, size, brightness, twinkle_seed, tint, created_at, sparkle_count";
export const limits = { nickname: 10, memo: 80 };
export const emptyDraft: Draft = { nickname: "", memo: "" };

export function toWish(row: WishRow): Wish {
  return {
    id: row.id,
    nickname: row.nickname,
    memo: row.memo,
    azimuth: row.azimuth,
    altitude: row.altitude,
    size: row.size,
    brightness: row.brightness,
    twinkleSeed: row.twinkle_seed,
    tint: row.tint,
    createdAt: Date.parse(row.created_at),
    sparkleCount: row.sparkle_count ?? 0,
  };
}

/** 방위각과 고도를 반지름 radius인 하늘 돔의 좌표로 바꿉니다. */
export function skyPoint({ azimuth, altitude }: Star, radius: number) {
  const a = azimuth * Math.PI / 180, h = altitude * Math.PI / 180;
  return { x: Math.cos(h) * Math.sin(a) * radius, y: Math.sin(h) * radius, z: -Math.cos(h) * Math.cos(a) * radius };
}

/** Postgres char_length와 같게 유니코드 코드 포인트로 셉니다. */
export function countChars(value: string) {
  return [...value].length;
}

export function clipChars(value: string, max: number) {
  const chars = [...value];
  return chars.length > max ? chars.slice(0, max).join("") : value;
}

// 짝이 없는 서로게이트와 제어 문자는 Postgres가 저장하지 못하거나 화면에 보이지 않습니다.
const broken = /\p{Cs}|[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u;
const visible = /[^\s\p{Cf}\p{Cc}\u115f\u1160\u2800\u3164\uffa0]/u;

function clean(value: unknown, max: number) {
  if (typeof value !== "string") return null;
  const text = value.replace(/\r\n?/g, "\n").trim();
  if (!visible.test(text) || broken.test(text) || countChars(text) > max) return null;
  return text;
}

/** 브라우저와 서버가 함께 쓰는 검증입니다. 통과하지 못하면 null을 돌려줍니다. */
export function parseDraft(input: unknown): Draft | null {
  if (!input || typeof input !== "object") return null;
  const { nickname, memo } = input as Record<string, unknown>;
  const name = clean(nickname, limits.nickname);
  const wish = clean(memo, limits.memo);
  if (!name || !wish || name.includes("\n")) return null;
  return { nickname: name, memo: wish };
}

export function isUuid(value: unknown): value is string {
  return typeof value === "string"
    && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}
