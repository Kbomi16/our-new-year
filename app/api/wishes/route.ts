import { ensureVisitorCookie, setEditCookie } from "../../../lib/browser";
import { hashEditSecret, newEditSecret } from "../../../lib/edit-secret";
import { loadMine, ownedWish } from "../../../lib/mine";
import { allow, clientIp } from "../../../lib/rate-limit";
import { fail, readJson } from "../../../lib/request";
import { chooseStar } from "../../../lib/stars";
import { adminClient } from "../../../lib/supabase-admin";
import { isUuid, parseDraft, publicColumns, toWish, type WishRow } from "../../../lib/wishes";

const once = "이 브라우저에서는 소원을 하나만 남길 수 있어요.";
const invalid = "닉네임과 소원을 확인해 주세요.";
const notReady = "하늘을 아직 준비하지 못했어요.";
const tooFast = "요청이 너무 잦아요. 잠시 후 다시 시도해 주세요.";

export async function POST(request: Request) {
  const client = adminClient();
  if (!client) return fail(notReady, 503);
  // 통신사나 회사망은 여러 사람이 한 IP를 함께 쓰므로 너무 빡빡하게 잡지 않습니다.
  if (!allow(`post:${clientIp(request)}`, 30, 60_000)) return fail(tooFast, 429);

  const body = await readJson(request);
  const draft = parseDraft(body);
  const visitor = body?.visitor;
  if (!draft || !isUuid(visitor)) return fail(invalid, 400);

  try {
    const mine = await loadMine(client, visitor);
    if (mine.hung) return fail(mine.deleted ? "숨겨진 소원은 다시 남길 수 없어요." : once, 409);

    const browserKey = await ensureVisitorCookie();
    const recent = await client.from("wishes").select("azimuth, altitude, size, brightness, twinkle_seed, tint", { count: "exact" })
      .is("deleted_at", null).order("id", { ascending: false }).limit(300);
    if (recent.error) throw recent.error;
    const taken = recent.data.map(row => ({
      azimuth: row.azimuth, altitude: row.altitude, size: row.size, brightness: row.brightness,
      twinkleSeed: row.twinkle_seed, tint: row.tint,
    }));
    const star = chooseStar(browserKey, recent.count ?? taken.length, taken);

    const secret = newEditSecret();
    const { data, error } = await client.from("wishes").insert({
      nickname: draft.nickname,
      memo: draft.memo,
      profile: draft.profile,
      azimuth: star.azimuth,
      altitude: star.altitude,
      size: star.size,
      brightness: star.brightness,
      twinkle_seed: star.twinkleSeed,
      tint: star.tint,
      visitor_id: visitor,
      browser_key: browserKey,
      edit_secret_hash: hashEditSecret(secret),
    }).select(publicColumns).single();
    if (error?.code === "23505") return fail(once, 409);
    if (error) throw error;

    await setEditCookie(secret);
    return Response.json({ wish: toWish(data as WishRow) }, { status: 201 });
  } catch (error) {
    console.error("wish insert failed", error);
    return fail("소원을 남기지 못했어요. 잠시 후 다시 시도해 주세요.", 500);
  }
}

export async function PATCH(request: Request) {
  const client = adminClient();
  if (!client) return fail(notReady, 503);
  if (!allow(`patch:${clientIp(request)}`, 30, 60_000)) return fail(tooFast, 429);

  const draft = parseDraft(await readJson(request));
  if (!draft) return fail(invalid, 400);

  try {
    const row = await ownedWish(client);
    if (!row) return fail("내 소원만 수정할 수 있어요.", 403);
    if (row.deleted_at) return fail("숨겨진 소원은 수정할 수 없어요.", 403);
    const { data, error } = await client.from("wishes").update({
      nickname: draft.nickname,
      memo: draft.memo,
      profile: draft.profile,
    })
      .eq("id", row.id).is("deleted_at", null).select(publicColumns).maybeSingle();
    if (error) throw error;
    if (!data) return fail("숨겨진 소원은 수정할 수 없어요.", 403);
    return Response.json({ wish: toWish(data as WishRow) });
  } catch (error) {
    console.error("wish update failed", error);
    return fail("소원을 수정하지 못했어요. 잠시 후 다시 시도해 주세요.", 500);
  }
}
