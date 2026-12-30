import test from "node:test";
import assert from "node:assert/strict";
import { fireworkPlan } from "../lib/fireworks.ts";

test("폭죽은 여러 색으로 겹쳐 터지고 해가 뜨기 전에 잦아든다", () => {
  const mobile = fireworkPlan(true, 0.2);
  const desktop = fireworkPlan(false, 0.2);
  assert.ok(mobile.length >= 26);
  assert.equal(desktop.length, mobile.length);
  assert.ok(mobile.every(burst => burst.count >= 96));
  assert.ok(desktop.every(burst => burst.count >= 150));
  const colors = new Set(mobile.map(burst => burst.color.join(",")));
  assert.ok(colors.size >= 4);
  assert.ok(mobile.some(burst => burst.color[2] > burst.color[0]));
  assert.ok(mobile.at(-1).at < 5.4);
  assert.ok(mobile.some(burst => burst.count > mobile[0].count));
  assert.deepEqual(fireworkPlan(true, 0.2), mobile);
});
