import test from "node:test";
import assert from "node:assert/strict";
import { keywordFor, keywords } from "../lib/keywords.ts";

test("같은 별의 키워드는 항상 같고 목록 안의 값이다", () => {
  assert.equal(keywords.length, 20);
  for (const item of keywords) {
    assert.ok(item.word);
    assert.ok(item.line);
  }
  for (const id of [1, 2, 7, 42, 1000]) {
    assert.deepEqual(keywordFor(id), keywordFor(id));
    assert.ok(keywords.some(item => item.word === keywordFor(id).word));
  }
  const words = new Set(Array.from({ length: 80 }, (_, i) => keywordFor(i + 1).word));
  assert.ok(words.size > 8, `키워드가 한쪽으로 몰렸습니다 ${words.size}`);
});
