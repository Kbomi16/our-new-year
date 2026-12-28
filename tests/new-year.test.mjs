import test from "node:test";
import assert from "node:assert/strict";
import { finalCount, newYear, parseTestTime, remaining } from "../lib/clock.ts";
import { isInAppBrowser, shareText, threadsUrl } from "../lib/share.ts";
import { durations, stage, timelineTime } from "../lib/show.ts";

test("기준 시각은 기기 시간대와 상관없이 한국 시각 0시다", () => {
  assert.equal(new Date(newYear).toISOString(), "2026-12-31T15:00:00.000Z");
});

test("남은 시간은 음수가 되지 않는다", () => {
  assert.deepEqual(remaining(newYear - (3 * 86400 + 13 * 3600 + 19 * 60 + 24) * 1000), { days: 3, hours: 13, minutes: 19, seconds: 24 });
  assert.deepEqual(remaining(newYear + 5000), { days: 0, hours: 0, minutes: 0, seconds: 0 });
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
  assert.ok(durations.short >= 4 && durations.short <= 5);
  assert.equal(stage(0).lift, 0);
  assert.ok(stage(6.5).gather === 1 && stage(6.5).dissolve === 0 && stage(6.5).dawn === 0);
  assert.deepEqual({ dawn: stage(12).dawn, arrive: stage(12).arrive }, { dawn: 1, arrive: 1 });
});

test("공유 문구와 Threads 주소를 시각과 참여 여부에 맞춘다", () => {
  assert.equal(shareText({ dawn: false, hung: true, total: 7 }), "2027년 소원을 풍등으로 띄웠어요. 함께 하늘에 소원을 날려 보세요.");
  assert.equal(shareText({ dawn: true, hung: false, total: 1234 }), "새해 복 많이 받으세요. 우리 함께 풍등 1,234개를 띄웠어요.");
  assert.doesNotMatch(shareText({ dawn: false, hung: false, total: 0 }), /띄웠어요/);
  const url = new URL(threadsUrl("소원 & 덕담", "https://example.com"));
  assert.equal(url.origin + url.pathname, "https://www.threads.com/intent/post");
  assert.equal(url.searchParams.get("text"), "소원 & 덕담");
  assert.equal(url.searchParams.get("url"), "https://example.com");
  assert.ok(isInAppBrowser("Mozilla/5.0 (iPhone) Barcelona 350.0") && !isInAppBrowser("Mozilla/5.0 (iPhone) Version/19.0 Safari/604.1"));
});
