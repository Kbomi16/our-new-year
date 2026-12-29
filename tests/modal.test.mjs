import test from "node:test";
import assert from "node:assert/strict";
import { shareImageHint, shareImageKind } from "../lib/share.ts";
import { createSparkleGate, sparkleRetryMs, sparkleWaitMs } from "../lib/sparkle.ts";

test("새해 이후 수정 권한이 있을 때만 공유 문구에 맞는 이미지를 고른다", () => {
  assert.equal(shareImageKind("wish", true, true), "wish");
  assert.equal(shareImageKind("keyword", true, true), "keyword");
  assert.equal(shareImageKind("count", true, true), "sky");
  assert.equal(shareImageKind("invite", true, true), "sky");
  assert.equal(shareImageKind("wish", false, true), "sky");
  assert.equal(shareImageKind("keyword", true, false), "sky");
  assert.equal(shareImageHint("wish"), "내 소원 이미지를 저장하거나 공유해요");
  assert.equal(shareImageHint("keyword"), "키워드 이미지를 저장하거나 공유해요");
  assert.equal(shareImageHint("sky"), "하늘 이미지를 저장하거나 공유해요");
});

test("반짝 보내기는 첫 탭에서 잠기고 쿨다운과 실패 재시도를 지킨다", () => {
  const gate = createSparkleGate();
  assert.equal(gate.canStart(1_000, { sent: false, checking: false, sending: false, enabled: true }), true);
  assert.equal(gate.start(1_000), true);
  assert.equal(gate.start(1_000), false);
  assert.equal(gate.canStart(1_100, { sent: false, checking: false, sending: false, enabled: true }), false);
  gate.finish(1_400, false);
  assert.equal(gate.canStart(1_400, { sent: false, checking: false, sending: false, enabled: true }), false);
  assert.equal(gate.canStart(1_000 + sparkleWaitMs, { sent: false, checking: false, sending: false, enabled: true }), true);

  assert.equal(gate.start(3_000), true);
  gate.finish(3_200, true);
  assert.equal(gate.canStart(3_200, { sent: false, checking: false, sending: false, enabled: true }), false);
  assert.equal(gate.canStart(3_200 + sparkleRetryMs, { sent: false, checking: false, sending: false, enabled: true }), true);

  assert.equal(gate.canStart(5_000, { sent: true, checking: false, sending: false, enabled: true }), false);
  assert.equal(gate.canStart(5_000, { sent: false, checking: true, sending: false, enabled: true }), false);
  assert.equal(gate.canStart(5_000, { sent: false, checking: false, sending: true, enabled: true }), false);
  assert.equal(gate.canStart(5_000, { sent: false, checking: false, sending: false, enabled: false }), false);
});
