import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ensureVisitorCookie, readEditCookie } from "./browser";
import { hashEditSecret, secretsMatch } from "./edit-secret";
import { isUuid, publicColumns, toWish, type Wish, type WishRow } from "./wishes";

type MineRow = WishRow & { edit_secret_hash: string; deleted_at: string | null };

const mineColumns = `${publicColumns}, edit_secret_hash, deleted_at`;

export type MineState = {
  hung: boolean;
  deleted: boolean;
  editable: boolean;
  wish: Wish | null;
};

async function findBy(client: SupabaseClient, column: string, value: string) {
  const { data, error } = await client.from("wishes").select(mineColumns).eq(column, value).maybeSingle();
  if (error) throw error;
  return data as MineRow | null;
}

/** 수정 권한은 wish_edit 쿠키로만 확인합니다. */
export async function ownedWish(client: SupabaseClient) {
  const secret = await readEditCookie();
  if (!secret) return null;
  const row = await findBy(client, "edit_secret_hash", hashEditSecret(secret));
  return row && secretsMatch(secret, row.edit_secret_hash) ? row : null;
}

/** visitor_id와 browser_key는 이미 남겼는지 알아보는 데만 쓰고 수정 권한은 주지 않습니다. */
export async function loadMine(client: SupabaseClient, visitor: unknown): Promise<MineState> {
  const browserKey = await ensureVisitorCookie();
  const owned = await ownedWish(client);
  const row = owned
    ?? await findBy(client, "browser_key", browserKey)
    ?? (isUuid(visitor) ? await findBy(client, "visitor_id", visitor) : null);
  if (!row) return { hung: false, deleted: false, editable: false, wish: null };
  const deleted = Boolean(row.deleted_at);
  return { hung: true, deleted, editable: Boolean(owned) && !deleted, wish: deleted ? null : toWish(row) };
}
