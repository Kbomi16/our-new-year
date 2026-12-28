export const colors = {
  gold: { name: "금빛", hex: "#ffb84a", light: "#ffd98a", deep: "#f2922e" },
  orange: { name: "주황", hex: "#ff8f3e", light: "#ffbb78", deep: "#e0601f" },
  rose: { name: "장밋빛", hex: "#ff93a2", light: "#ffc2c6", deep: "#e0607c" },
  cream: { name: "크림", hex: "#ffe6bd", light: "#fff6e2", deep: "#eebf82" },
};

export type Color = keyof typeof colors;
export type Draft = { color: Color; nickname: string; memo: string };
export type Position = { x: number; y: number; z: number };
export type Lantern = Draft & { id: number; createdAt: number; position: Position };
export type LanternPage = { items: Lantern[]; total: number };

export type LanternRow = {
  id: number;
  color: Color;
  nickname: string;
  memo: string;
  pos_x: number;
  pos_y: number;
  pos_z: number;
  created_at: string;
};

export const publicColumns = "id, color, nickname, memo, pos_x, pos_y, pos_z, created_at";
export const limits = { nickname: 10, memo: 80 };
export const emptyDraft: Draft = { color: "gold", nickname: "", memo: "" };

export function toLantern(row: LanternRow): Lantern {
  return {
    id: row.id,
    color: row.color,
    nickname: row.nickname,
    memo: row.memo,
    createdAt: Date.parse(row.created_at),
    position: { x: row.pos_x, y: row.pos_y, z: row.pos_z },
  };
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
  const { color, nickname, memo } = input as Record<string, unknown>;
  if (typeof color !== "string" || !Object.hasOwn(colors, color)) return null;
  const name = clean(nickname, limits.nickname);
  const wish = clean(memo, limits.memo);
  if (!name || !wish || name.includes("\n")) return null;
  return { color: color as Color, nickname: name, memo: wish };
}

export function isUuid(value: unknown): value is string {
  return typeof value === "string"
    && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}
