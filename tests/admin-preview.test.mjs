import test from "node:test";
import assert from "node:assert/strict";
import { previewHref, previewSearch } from "../lib/admin-preview.ts";

test("관리자 미리보기는 밤, 카운트다운, 폭죽, 해돋이, 낮을 다시 볼 수 있다", () => {
  assert.equal(previewSearch("night"), "testTime=2026-12-31T22%3A00%3A00%2B09%3A00");
  assert.equal(previewSearch("count"), "testReset=1&testTime=2026-12-31T23%3A59%3A50%2B09%3A00");
  assert.equal(previewSearch("fireworks"), "testReset=1&testTime=2027-01-01T00%3A00%3A00%2B09%3A00&showAt=0.4");
  assert.equal(previewSearch("sunrise"), "testReset=1&testTime=2027-01-01T00%3A00%3A09%2B09%3A00&showAt=9");
  assert.equal(previewSearch("day"), "testTime=2027-01-01T09%3A00%3A00%2B09%3A00");
  assert.equal(previewSearch("full"), previewSearch("count"));
  assert.equal(previewSearch("after"), previewSearch("day"));
  assert.equal(previewSearch("nope"), previewSearch("count"));
  assert.equal(previewHref("sunrise"), "/admin/show?mode=sunrise");
});
