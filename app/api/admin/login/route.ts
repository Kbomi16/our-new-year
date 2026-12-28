import { passwordMatches, startAdminSession } from "../../../../lib/admin";
import { allow, clientIp } from "../../../../lib/rate-limit";
import { fail, readJson } from "../../../../lib/request";

export async function POST(request: Request) {
  if (!allow(`login:${clientIp(request)}`, 10, 60_000)) return fail("잠시 후 다시 시도해 주세요.", 429);
  const body = await readJson(request);
  if (!passwordMatches(body?.password)) return fail("비밀번호를 확인해 주세요.", 401);
  await startAdminSession();
  return Response.json({ ok: true });
}
