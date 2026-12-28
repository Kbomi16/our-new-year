import "server-only";
import type { Color } from "./lanterns";
import { adminClient } from "./supabase-admin";

export type AdminLantern = {
  id: number;
  color: Color;
  nickname: string;
  memo: string;
  created_at: string;
  deleted_at: string | null;
};

export const adminPageSize = 100;

/** 부르는 쪽에서 관리자 세션을 먼저 확인해야 합니다. */
export async function listAdminLanterns(before?: number): Promise<AdminLantern[] | null> {
  const client = adminClient();
  if (!client) return null;
  let query = client.from("lanterns").select("id, color, nickname, memo, created_at, deleted_at")
    .order("id", { ascending: false }).limit(adminPageSize);
  if (before) query = query.lt("id", before);
  const { data, error } = await query;
  return error ? null : data as AdminLantern[];
}
