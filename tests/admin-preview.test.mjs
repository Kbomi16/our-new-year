import test from "node:test";
import assert from "node:assert/strict";
import { previewHref, previewSearch } from "../lib/admin-preview.ts";

test("관리자 미리보기는 마지막 10초, 짧은 연출, 해돋이 이후를 다시 틀 수 있다", () => {
  assert.equal(previewSearch("full"), "testReset=1&testTime=2026-12-31T23%3A59%3A50%2B09%3A00");
  assert.equal(previewSearch("short"), "testReset=1&testTime=2027-01-01T00%3A00%3A10%2B09%3A00");
  assert.equal(previewSearch("after"), "testTime=2027-01-01T09%3A00%3A00%2B09%3A00");
  assert.equal(previewSearch("nope"), previewSearch("full"));
  assert.equal(previewHref("short"), "/admin/show?mode=short");
});
