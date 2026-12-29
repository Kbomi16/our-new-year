import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { hashEditSecret, newEditSecret, secretsMatch } from "../lib/edit-secret.ts";
import { allow } from "../lib/rate-limit.ts";
import { readJson } from "../lib/request.ts";
import { angleBetween, chooseStar } from "../lib/stars.ts";
import { clipChars, countChars, isUuid, parseDraft, skyPoint, tints } from "../lib/wishes.ts";

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const draft = { nickname: "보미", memo: "<b>모두 건강하길</b>" };

test("필수 입력과 길이만 통과하고 소원은 텍스트 그대로 둔다", () => {
  for (const invalid of [
    { nickname: "   " }, { memo: "\n \t" }, { nickname: 2 }, { memo: [] },
    { nickname: "가".repeat(9) }, { memo: "나".repeat(81) }, { nickname: "두\n줄" },
    { nickname: "\u200b\u200b" }, { memo: "\u3164" }, { memo: "널\u0000" }, { memo: "\ud83c" },
  ]) assert.equal(parseDraft({ ...draft, ...invalid }), null, JSON.stringify(invalid));
  assert.equal(parseDraft(null), null);
  assert.deepEqual(parseDraft({ ...draft, nickname: " 보미 ", id: 42 }), { ...draft, profile: "star" });
});

test("글자 수는 유니코드 코드 포인트로 센다", () => {
  assert.equal(countChars("⭐소원"), 3);
  assert.ok(parseDraft({ ...draft, nickname: "⭐".repeat(8), memo: "✨".repeat(80) }));
  assert.equal(parseDraft({ ...draft, nickname: "⭐".repeat(9) }), null);
  assert.equal(clipChars("⭐".repeat(12), 8), "⭐".repeat(8));
});

test("별 자리는 키마다 정해져 있고 첫 화면부터 360도에 퍼진다", () => {
  const taken = [];
  let tight = 0;
  for (let i = 0; i < 200; i++) {
    const star = chooseStar(`key-${i}`, i, taken);
    assert.ok(star.azimuth >= 0 && star.azimuth < 360);
    assert.ok(star.altitude >= 15 && star.altitude <= 80);
    assert.ok(star.size > 0 && star.size <= 3);
    assert.ok(star.brightness > 0 && star.brightness <= 1);
    assert.ok(tints.includes(star.tint));
    if (i < 14) {
      const facing = star.azimuth > 180 ? star.azimuth - 360 : star.azimuth;
      assert.ok(Math.abs(facing) <= 20, `첫 별이 화면 밖에 있습니다 ${star.azimuth}`);
    }
    if (taken.some(other => angleBetween(star, other) < 2.2)) tight++;
    taken.push(star);
  }
  assert.ok(tight < 16, `가까이 겹친 별 ${tight}개`);
  assert.deepEqual(chooseStar("same", 5, taken), chooseStar("same", 5, taken));
  const together = Array.from({ length: 20 }, (_, i) => chooseStar(`together-${i}`, 50, taken.slice(0, 50)));
  assert.equal(new Set(together.map(star => `${star.azimuth},${star.altitude}`)).size, 20);
  const later = taken.slice(14);
  const quarters = [0, 0, 0, 0];
  for (const star of later) quarters[Math.floor(star.azimuth / 90)]++;
  assert.ok(quarters.every(count => count > 20), `방위가 한쪽으로 몰렸습니다 ${quarters}`);
  const bright = taken.filter(star => star.size >= 1.7).length;
  assert.ok(bright > 8 && bright < 50, `큰 별 비율 ${bright}`);
});

test("방위각과 고도를 하늘 좌표로 바꾼다", () => {
  const north = skyPoint({ azimuth: 0, altitude: 0 }, 10);
  assert.ok(Math.abs(north.x) < 1e-9 && Math.abs(north.y) < 1e-9 && Math.abs(north.z + 10) < 1e-9);
  const up = skyPoint({ azimuth: 90, altitude: 90 }, 10);
  assert.ok(Math.abs(up.y - 10) < 1e-9);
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

test("DB는 공개 열 읽기만 허용하고 별 색 목록이 코드와 같다", () => {
  const sql = read("supabase/schema.sql");
  assert.match(sql, /force row level security/);
  assert.match(sql, /using \(deleted_at is null\)/);
  assert.match(sql, /grant select \(id, nickname, memo, azimuth, altitude, size, brightness, twinkle_seed, tint, created_at\)/);
  assert.match(sql, /char_length\(nickname\) between 1 and 8/);
  assert.doesNotMatch(sql, /char_length\(nickname\) between 1 and 10/);
  assert.doesNotMatch(sql, /grant[^;]*(insert|update|delete)[^;]*to[^;]*(anon|authenticated)/);
  assert.doesNotMatch(sql, /insert into public\.wishes/);
  assert.match(sql, /grant select \(sparkle_count\) on table public\.wishes to anon, authenticated/);
  assert.match(sql, /alter table public\.wish_sparkles force row level security/);
  assert.match(sql, /revoke all on table public\.wish_sparkles from public, anon, authenticated/);
  assert.match(sql, /revoke all on function public\.send_wish_sparkle\(bigint, uuid, uuid\) from public, anon, authenticated/);
  assert.match(sql, /grant execute on function public\.send_wish_sparkle\(bigint, uuid, uuid\) to service_role/);
  assert.doesNotMatch(sql, /alter publication supabase_realtime add table public\.wish_sparkles/);
  const allowed = sql.match(/tint in \(([^)]*)\)/)[1].match(/\w+/g);
  assert.deepEqual(allowed, [...tints]);
});

test("환경 변수 예시에는 이름만 적는다", () => {
  const lines = read(".env.example").split("\n").filter(line => line && !line.startsWith("#"));
  for (const line of lines) assert.match(line, /^[A-Z_]+=$/);
  assert.doesNotMatch(lines.join("\n"), /NEXT_PUBLIC_.*(SECRET|SERVICE|ADMIN)/);
});
