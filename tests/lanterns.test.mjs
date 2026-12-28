import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { hashEditSecret, newEditSecret, secretsMatch } from "../lib/edit-secret.ts";
import { clipChars, colors, countChars, isUuid, parseDraft } from "../lib/lanterns.ts";
import { choosePlace, separation, spreadDegrees } from "../lib/place.ts";
import { allow } from "../lib/rate-limit.ts";
import { readJson } from "../lib/request.ts";
import { lookEye } from "../lib/view.ts";

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const draft = { color: "gold", nickname: "보미", memo: "<b>모두 건강하길</b>" };

test("필수 입력과 길이, 허용한 색만 통과하고 소원은 텍스트 그대로 둔다", () => {
  for (const invalid of [
    { nickname: "   " }, { memo: "\n \t" }, { nickname: 2 }, { memo: [] }, { color: "blue" }, { color: "toString" },
    { nickname: "가".repeat(11) }, { memo: "나".repeat(81) }, { nickname: "두\n줄" },
    { nickname: "\u200b\u200b" }, { memo: "\u3164" }, { memo: "널\u0000" }, { memo: "\ud83c" },
  ]) assert.equal(parseDraft({ ...draft, ...invalid }), null, JSON.stringify(invalid));
  assert.equal(parseDraft(null), null);
  assert.deepEqual(parseDraft({ ...draft, nickname: " 보미 ", id: 42 }), draft);
});

test("글자 수는 유니코드 코드 포인트로 센다", () => {
  assert.equal(countChars("🏮소원"), 3);
  assert.ok(parseDraft({ ...draft, nickname: "🏮".repeat(10), memo: "🎆".repeat(80) }));
  assert.equal(parseDraft({ ...draft, nickname: "🏮".repeat(11) }), null);
  assert.equal(clipChars("🏮".repeat(12), 10), "🏮".repeat(10));
});

test("자리는 키마다 정해져 있고 동시에 등록해도 겹치지 않는다", () => {
  const taken = [];
  let tight = 0;
  let hidden = 0;
  for (let i = 0; i < 200; i++) {
    const place = choosePlace(`key-${i}`, i, taken);
    assert.ok(place.y >= 1.7 && Object.values(place).every(Number.isFinite));
    if (taken.some(other => separation(place, other) < 0.5)) tight++;
    if (taken.some(other => separation(place, other, lookEye(place)) < 0.8)) hidden++;
    taken.push(place);
  }
  assert.ok(tight < 12, `가까이 겹친 풍등 ${tight}개`);
  assert.ok(hidden < 12, `띄운 직후 가려진 풍등 ${hidden}개`);
  assert.deepEqual(choosePlace("same", 5, taken), choosePlace("same", 5, taken));
  const together = Array.from({ length: 20 }, (_, i) => choosePlace(`together-${i}`, 50, taken.slice(0, 50)));
  assert.equal(new Set(together.map(place => JSON.stringify(place))).size, 20);
  assert.ok(spreadDegrees(0) < 14 && spreadDegrees(1000) === 95);
});

test("수정용 비밀값은 해시로만 비교한다", () => {
  const secret = newEditSecret();
  assert.equal(secret.length, 64);
  assert.notEqual(hashEditSecret(secret), secret);
  assert.ok(secretsMatch(secret, hashEditSecret(secret)));
  assert.ok(!secretsMatch(newEditSecret(), hashEditSecret(secret)));
  assert.ok(isUuid(crypto.randomUUID()) && !isUuid("1' or 1=1"));
});

test("요청 크기와 짧은 시간의 반복 요청을 제한한다", async () => {
  const request = body => new Request("http://x", { method: "POST", body });
  assert.deepEqual(await readJson(request('{"a":1}')), { a: 1 });
  assert.equal(await readJson(request("nope")), null);
  assert.equal(await readJson(request(JSON.stringify({ memo: "가".repeat(3000) }))), null);
  assert.deepEqual([0, 1, 2, 3].map(i => allow("ip", 3, 1000, i)), [true, true, true, false]);
  assert.equal(allow("ip", 3, 1000, 1500), true);
});

test("DB는 공개 열 읽기만 허용하고 색 목록이 코드와 같다", () => {
  const sql = read("supabase/schema.sql");
  assert.match(sql, /force row level security/);
  assert.match(sql, /using \(deleted_at is null\)/);
  assert.match(sql, /grant select \(id, color, nickname, memo, pos_x, pos_y, pos_z, created_at\)/);
  assert.doesNotMatch(sql, /grant[^;]*(insert|update|delete)[^;]*to[^;]*(anon|authenticated)/);
  assert.doesNotMatch(sql, /insert into/);
  const allowed = sql.match(/color in \(([^)]*)\)/)[1].match(/\w+/g);
  assert.deepEqual(allowed, Object.keys(colors));
});

test("환경 변수 예시에는 이름만 적는다", () => {
  const lines = read(".env.example").split("\n").filter(line => line && !line.startsWith("#"));
  for (const line of lines) assert.match(line, /^[A-Z_]+=$/);
  assert.doesNotMatch(lines.join("\n"), /NEXT_PUBLIC_.*(SECRET|SERVICE|ADMIN)/);
});
