import { ensureVisitorCookie } from "../../../../../lib/browser";
import { allow, clientIp } from "../../../../../lib/rate-limit";
import { fail, readJson } from "../../../../../lib/request";
import { adminClient } from "../../../../../lib/supabase-admin";
import { isUuid } from "../../../../../lib/wishes";

const notReady = "하늘을 아직 준비하지 못했어요.";
const tooFast = "요청이 너무 잦아요. 잠시 후 다시 시도해 주세요.";

function wishIdOf(value: unknown) {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0 ? value : null;
}

export async function POST(request: Request) {
  const client = adminClient();
  if (!client) return fail(notReady, 503);
  if (!allow(`sparkle-status:${clientIp(request)}`, 60, 60_000)) return fail(tooFast, 429);

  const body = await readJson(request);
  const wishId = wishIdOf(body?.wishId);
  const visitor = body?.visitor;
  if (!wishId || !isUuid(visitor)) return fail("반짝을 확인하지 못했어요.", 400);

  try {
    const browserKey = await ensureVisitorCookie();
    const { data, error } = await client.from("wish_sparkles").select("id")
      .eq("wish_id", wishId)
      .or(`visitor_id.eq.${visitor},browser_key.eq.${browserKey}`)
      .limit(1);
    if (error) throw error;
    return Response.json({ sent: Boolean(data?.length) });
  } catch (error) {
    console.error("sparkle status failed", error);
    return fail("반짝을 확인하지 못했어요. 잠시 후 다시 시도해 주세요.", 500);
  }
}
