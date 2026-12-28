import { ensureVisitorCookie } from "../../../../lib/browser";
import { ownedWish } from "../../../../lib/mine";
import { allow, clientIp } from "../../../../lib/rate-limit";
import { fail, readJson } from "../../../../lib/request";
import { adminClient } from "../../../../lib/supabase-admin";
import { isUuid } from "../../../../lib/wishes";

const notReady = "하늘을 아직 준비하지 못했어요.";
const tooFast = "요청이 너무 잦아요. 잠시 후 다시 시도해 주세요.";

function wishIdOf(value: unknown) {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0 ? value : null;
}

export async function POST(request: Request) {
  const client = adminClient();
  if (!client) return fail(notReady, 503);
  if (!allow(`sparkle:${clientIp(request)}`, 60, 60_000)) return fail(tooFast, 429);

  const body = await readJson(request);
  const wishId = wishIdOf(body?.wishId);
  const visitor = body?.visitor;
  if (!wishId || !isUuid(visitor)) return fail("반짝을 보내지 못했어요.", 400);

  try {
    const owned = await ownedWish(client);
    if (owned?.id === wishId) return fail("내 별에는 반짝을 보낼 수 없어요.", 403);

    const browserKey = await ensureVisitorCookie();
    const { data, error } = await client.rpc("send_wish_sparkle", {
      p_wish_id: wishId,
      p_visitor_id: visitor,
      p_browser_key: browserKey,
    });
    if (error?.code === "23505") {
      const current = await client.from("wishes").select("sparkle_count").eq("id", wishId).maybeSingle();
      return Response.json({ sparkleCount: current.data?.sparkle_count ?? 0, already: true });
    }
    if (error) throw error;
    const row = Array.isArray(data) ? data[0] : data;
    const result = row?.result as string | undefined;
    const sparkleCount = Number(row?.sparkle_count ?? 0);
    if (result === "created") return Response.json({ sparkleCount }, { status: 201 });
    if (result === "duplicate") return Response.json({ sparkleCount, already: true });
    if (result === "own") return fail("내 별에는 반짝을 보낼 수 없어요.", 403);
    if (result === "not_found") return fail("별을 찾지 못했어요.", 404);
    return fail("반짝을 보내지 못했어요.", 400);
  } catch (error) {
    console.error("sparkle failed", error);
    return fail("반짝을 보내지 못했어요. 잠시 후 다시 시도해 주세요.", 500);
  }
}
