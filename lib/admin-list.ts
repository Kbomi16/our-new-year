import "server-only";
import { adminClient } from "./supabase-admin";

export type AdminWish = {
  id: number;
  nickname: string;
  memo: string;
  created_at: string;
  deleted_at: string | null;
};

export const adminPageSize = 100;

/** 부르는 쪽에서 관리자 세션을 먼저 확인해야 합니다. */
export async function listAdminWishes(before?: number): Promise<AdminWish[] | null> {
  const client = adminClient();
  if (!client) return null;
  let query = client.from("wishes").select("id, nickname, memo, created_at, deleted_at")
    .order("id", { ascending: false }).limit(adminPageSize);
  if (before) query = query.lt("id", before);
  const { data, error } = await query;
  return error ? null : data as AdminWish[];
}
