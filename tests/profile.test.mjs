import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { nicknameMarks, recentHoldMs } from "../lib/engage.ts";
import { defaultProfile, parseProfile, profileSrc, profiles } from "../lib/profiles.ts";
import { emptyDraft, parseDraft, publicColumns, toWish } from "../lib/wishes.ts";

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const draft = { nickname: "보미", memo: "건강하기", profile: "moon" };

test("프로필은 정해 둔 3D 아이콘만 고를 수 있다", () => {
  assert.deepEqual(profiles.map(item => item.id), ["star", "moon", "comet", "sheep", "tteokguk", "pouch", "cloud", "heart"]);
  assert.deepEqual(profiles.map(item => item.label), ["별", "달", "별똥별", "양", "떡국", "복주머니", "구름", "하트"]);
  assert.equal(defaultProfile, "star");
  assert.equal(parseProfile("moon"), "moon");
  assert.equal(parseProfile("sheep"), "sheep");
  assert.equal(parseProfile("tteokguk"), "tteokguk");
  assert.equal(parseProfile("pouch"), "pouch");
  assert.equal(parseProfile("rabbit"), null);
  assert.equal(parseProfile("cat"), null);
  assert.equal(parseProfile("fox"), null);
  assert.equal(parseProfile("dragon"), null);
  assert.equal(parseProfile(""), null);
  assert.equal(emptyDraft.profile, "star");
  for (const item of profiles) {
    assert.ok(item.label);
    assert.equal(profileSrc(item.id), `/profiles/${item.id}.png`);
    assert.ok(existsSync(new URL(`../public/profiles/${item.id}.png`, import.meta.url)), item.id);
  }
});

test("소원을 남길 때 프로필을 저장하고 없으면 별로 둔다", () => {
  assert.deepEqual(parseDraft(draft), draft);
  assert.deepEqual(parseDraft({ nickname: "보미", memo: "건강하기" }), { nickname: "보미", memo: "건강하기", profile: "star" });
  assert.equal(parseDraft({ ...draft, profile: "dragon" }), null);
  assert.equal(parseDraft({ ...draft, profile: "rabbit" }), null);
  assert.equal(parseDraft({ ...draft, profile: "cat" }), null);
  assert.equal(parseDraft({ ...draft, profile: "fox" }), null);
  assert.equal(parseDraft({ ...draft, profile: 1 }), null);
  assert.match(publicColumns, /\bprofile\b/);
  const wish = toWish({
    id: 1, nickname: "보미", memo: "건강하기", profile: "tteokguk",
    azimuth: 10, altitude: 30, size: 1, brightness: 0.7, twinkle_seed: 1, tint: "white",
    created_at: "2026-12-29T00:00:00.000Z", sparkle_count: 0,
  });
  assert.equal(wish.profile, "tteokguk");
  assert.equal(toWish({
    id: 2, nickname: "보미", memo: "건강하기",
    azimuth: 10, altitude: 30, size: 1, brightness: 0.7, twinkle_seed: 1, tint: "white",
    created_at: "2026-12-29T00:00:00.000Z",
  }).profile, "star");
  assert.equal(toWish({
    id: 3, nickname: "보미", memo: "건강하기", profile: "fox",
    azimuth: 10, altitude: 30, size: 1, brightness: 0.7, twinkle_seed: 1, tint: "white",
    created_at: "2026-12-29T00:00:00.000Z",
  }).profile, "star");
  assert.equal(toWish({
    id: 4, nickname: "보미", memo: "건강하기", profile: "rabbit",
    azimuth: 10, altitude: 30, size: 1, brightness: 0.7, twinkle_seed: 1, tint: "white",
    created_at: "2026-12-29T00:00:00.000Z",
  }).profile, "star");
});

test("DB는 프로필 열을 공개로 읽고 정해 둔 값만 받는다", () => {
  const sql = read("supabase/schema.sql");
  assert.match(sql, /add column if not exists profile text not null default 'star'/);
  assert.match(sql, /profile in \('star', 'moon', 'comet', 'sheep', 'tteokguk', 'pouch', 'cloud', 'heart'\)/);
  assert.match(sql, /set profile = 'star'[\s\S]*profile in \('cat', 'fox'\)/);
  assert.match(sql, /set profile = 'sheep'[\s\S]*profile = 'rabbit'/);
  assert.match(sql, /grant select \(profile\) on table public\.wishes to anon, authenticated/);
});

test("최근 별 안내는 토스트처럼 잠시만 보여 준다", () => {
  assert.equal(recentHoldMs, 3600);
});

test("닉네임 같이 보기는 화면에 있는 별만 가까운 순으로 보여 준다", () => {
  const items = [
    { id: 1, nickname: "하늘", profile: "sheep" },
    { id: 2, nickname: "바다", profile: "moon" },
    { id: 3, nickname: "별", profile: "star" },
  ];
  const marks = nicknameMarks(items, id => id === 2 ? null : { x: id * 10, y: id * 4 }, 1);
  assert.deepEqual(marks, [{ id: 1, nickname: "하늘", profile: "sheep", x: 10, y: 4 }]);
  assert.deepEqual(nicknameMarks(items, () => null), []);
});
