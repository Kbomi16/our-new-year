import { loadMine } from "../../../../lib/mine";
import { fail, readJson } from "../../../../lib/request";
import { adminClient } from "../../../../lib/supabase-admin";

export async function POST(request: Request) {
  const client = adminClient();
  if (!client) return fail("하늘을 아직 준비하지 못했어요.", 503);
  const body = await readJson(request);
  try {
    return Response.json(await loadMine(client, body?.visitor));
  } catch (error) {
    console.error("lantern lookup failed", error);
    return fail("내 풍등을 확인하지 못했어요.", 500);
  }
}
