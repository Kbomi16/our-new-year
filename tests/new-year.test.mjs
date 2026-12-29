import test from "node:test";
import assert from "node:assert/strict";
import { finalCount, newYear, parseTestTime, remaining } from "../lib/clock.ts";
import { untilText } from "../lib/format.ts";
import { isInAppBrowser, shareText, threadsUrl } from "../lib/share.ts";
import { durations, showStep, stage, timelineTime } from "../lib/show.ts";

test("기준 시각은 기기 시간대와 상관없이 한국 시각 0시다", () => {
  assert.equal(new Date(newYear).toISOString(), "2026-12-31T15:00:00.000Z");
});

test("남은 시간은 음수가 되지 않는다", () => {
  assert.deepEqual(remaining(newYear - (3 * 86400 + 13 * 3600 + 19 * 60 + 24) * 1000), { days: 3, hours: 13, minutes: 19, seconds: 24 });
  assert.deepEqual(remaining(newYear + 5000), { days: 0, hours: 0, minutes: 0, seconds: 0 });
});

test("카운트다운 문구는 0일 남았어요를 쓰지 않는다", () => {
  assert.equal(untilText({ days: 3, hours: 1, minutes: 2 }), "새해까지 3일 남았어요");
  assert.equal(untilText({ days: 0, hours: 5, minutes: 2 }), "새해까지 5시간 남았어요");
  assert.equal(untilText({ days: 0, hours: 0, minutes: 8 }), "새해까지 8분 남았어요");
  assert.equal(untilText({ days: 0, hours: 0, minutes: 0 }), "새해까지 1분 남았어요");
});

test("마지막 10초만 10부터 1까지 센다", () => {
  assert.deepEqual([10_001, 10_000, 9001, 9000, 1, 0, -1].map(left => finalCount(newYear - left)), [null, 10, 10, 9, 1, null, null]);
});

test("테스트 시각은 시간대가 있는 ISO 문자열만 받는다", () => {
  assert.equal(parseTestTime("2026-12-31T23:59:45+09:00"), newYear - 15_000);
  assert.equal(parseTestTime("2026-12-31T23:59:45 09:00"), newYear - 15_000);
  assert.equal(parseTestTime("2026-12-31T14:59:45Z"), newYear - 15_000);
  for (const bad of [null, "", "2026-12-31", "2026-12-31T23:59:45", "내일", "2026-13-41T99:59:45Z", "1798729200000"]) {
    assert.equal(parseTestTime(bad), null, String(bad));
  }
});

test("짧은 버전도 같은 연출을 처음부터 끝까지 순서대로 지난다", () => {
  for (const kind of ["full", "short"]) {
    let before = -1;
    for (let t = 0; t <= durations[kind]; t += 0.1) {
      const now = timelineTime(kind, t);
      assert.ok(now >= before);
      before = now;
    }
    assert.equal(timelineTime(kind, durations[kind]), 12);
  }
  assert.ok(durations.short >= 5 && durations.short <= 6);
  assert.equal(stage(0).fireworks, 1);
  assert.equal(stage(0).dawn, 0);
  assert.equal(showStep(2), "midnight");
  assert.equal(showStep(6), "sunrise");
  assert.ok(stage(6).sun > 0 && stage(6).dawn > 0);
  assert.deepEqual({ dawn: stage(12).dawn, sun: stage(12).sun }, { dawn: 1, sun: 1 });
});

test("공유 문구와 Threads 주소를 시각과 참여 여부에 맞춘다", () => {
  assert.equal(shareText({ dawn: false, hung: true, total: 7 }), "우리 하늘에 별 7개가 떴어. 너도 하나 남겨 줘. 0시에 같이 보자.");
  assert.equal(shareText({ dawn: true, hung: false, total: 1234 }), "새해 첫 해가 떴어. 우리 하늘에 별 1,234개가 떴어. 너도 하나 남겨 줘.");
  assert.match(shareText({ dawn: false, hung: false, total: 0 }), /0시에 같이 하늘 보자/);
  assert.match(shareText({ dawn: true, hung: false, total: 0 }), /키워드를 확인해 봐/);
  const url = new URL(threadsUrl("소원 & 덕담", "https://example.com"));
  assert.equal(url.origin + url.pathname, "https://www.threads.com/intent/post");
  assert.equal(url.searchParams.get("text"), "소원 & 덕담");
  assert.equal(url.searchParams.get("url"), "https://example.com");
  assert.ok(isInAppBrowser("Mozilla/5.0 (iPhone) Barcelona 350.0") && !isInAppBrowser("Mozilla/5.0 (iPhone) Version/19.0 Safari/604.1"));
});
