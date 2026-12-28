import { isAdmin } from "../../../../lib/admin";
import { listAdminLanterns } from "../../../../lib/admin-list";
import { fail, readJson } from "../../../../lib/request";
import { adminClient } from "../../../../lib/supabase-admin";

export async function GET(request: Request) {
  if (!await isAdmin()) return fail("관리자만 할 수 있어요.", 401);
  const before = Number(new URL(request.url).searchParams.get("before"));
  const rows = await listAdminLanterns(Number.isSafeInteger(before) && before > 0 ? before : undefined);
  return rows ? Response.json({ rows }) : fail("풍등을 불러오지 못했어요.", 500);
}

export async function POST(request: Request) {
  if (!await isAdmin()) return fail("관리자만 할 수 있어요.", 401);
  const client = adminClient();
  if (!client) return fail("하늘을 아직 준비하지 못했어요.", 503);

  const body = await readJson(request);
  const id = body?.id;
  const action = body?.action;
  if (typeof id !== "number" || !Number.isSafeInteger(id) || id < 1 || (action !== "delete" && action !== "restore")) {
    return fail("요청을 확인해 주세요.", 400);
  }
  const { data, error } = await client.from("lanterns")
    .update({ deleted_at: action === "delete" ? new Date().toISOString() : null })
    .eq("id", id).select("id, deleted_at").maybeSingle();
  if (error || !data) return fail("풍등을 바꾸지 못했어요.", 500);
  return Response.json({ id: data.id, deletedAt: data.deleted_at });
}
