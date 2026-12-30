import test from "node:test";
import assert from "node:assert/strict";
import { installKind, isAppleMobile } from "../lib/install.ts";

test("이미 설치한 화면에서는 설치 버튼을 숨긴다", () => {
  assert.equal(installKind({ standalone: true, apple: false, prompt: true }), "hidden");
  assert.equal(installKind({ standalone: true, apple: true, prompt: false }), "hidden");
});

test("안드로이드는 설치 창이 있으면 바로 설치하고 아이폰은 안내를 연다", () => {
  assert.equal(installKind({ standalone: false, apple: false, prompt: true }), "prompt");
  assert.equal(installKind({ standalone: false, apple: true, prompt: false }), "guide");
  assert.equal(installKind({ standalone: false, apple: false, prompt: false }), "guide");
});

test("아이폰과 아이패드는 홈 화면 안내 대상으로 본다", () => {
  assert.equal(isAppleMobile("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)", 5), true);
  assert.equal(isAppleMobile("Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)", 5), true);
  assert.equal(isAppleMobile("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 5), true);
  assert.equal(isAppleMobile("Mozilla/5.0 (Linux; Android 14)", 5), false);
  assert.equal(isAppleMobile("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 0), false);
});
