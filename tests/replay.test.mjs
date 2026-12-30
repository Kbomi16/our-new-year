import test from "node:test";
import assert from "node:assert/strict";
import { newYear } from "../lib/clock.ts";
import { canReplay, replayScenes, replayStart } from "../lib/replay.ts";

test("1월 1일 이후에만 장면 다시 보기를 연다", () => {
  assert.equal(canReplay(newYear - 1), false);
  assert.equal(canReplay(newYear), true);
  assert.equal(canReplay(newYear + 60_000), true);
});

test("다시 보기 장면은 밤, 카운트다운, 폭죽, 해돋이, 낮이다", () => {
  assert.deepEqual(replayScenes.map(scene => scene.label), ["밤", "카운트다운", "폭죽", "해돋이", "낮"]);
  assert.deepEqual(replayStart("night"), { kind: "hold", dawn: 0 });
  assert.deepEqual(replayStart("day"), { kind: "hold", dawn: 1 });
  assert.deepEqual(replayStart("count"), { kind: "count", lead: 10 });
  assert.deepEqual(replayStart("fireworks"), { kind: "show", at: 0.4 });
  assert.deepEqual(replayStart("sunrise"), { kind: "show", at: 9 });
});
