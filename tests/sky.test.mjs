import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { nicknameMarks, placeNames } from "../lib/engage.ts";
import { brightDawn, stage, sunHeight } from "../lib/show.ts";
import { displayStar, skyPoint } from "../lib/wishes.ts";
import { openingYaw, skyQuality } from "../lib/sky-view.ts";

test("소원 별은 저장된 좌표를 유지하고 화면에만 낮고 가운데로 모은다", () => {
  assert.deepEqual(displayStar({ azimuth: 0, altitude: 15 }), { azimuth: 0, altitude: 10 });
  assert.deepEqual(displayStar({ azimuth: 0, altitude: 40 }), { azimuth: 0, altitude: 28 });
  assert.deepEqual(displayStar({ azimuth: 0, altitude: 80 }), { azimuth: 0, altitude: 50 });
  const mid = displayStar({ azimuth: 90, altitude: 27.5 });
  assert.ok(Math.abs(mid.altitude - 19) < 1e-9);
  const shifted = displayStar({ azimuth: 90, altitude: 40 });
  const expected = 90 - 0.32 * Math.sin(Math.PI / 2) * 180 / Math.PI;
  assert.ok(Math.abs(shifted.azimuth - expected) < 1e-9);
  const stored = skyPoint({ azimuth: 30, altitude: 40, size: 1, brightness: 1, twinkleSeed: 1, tint: "white" }, 600);
  assert.ok(Math.abs(stored.y - Math.sin(40 * Math.PI / 180) * 600) < 1e-6);
});

test("해돋이 시각과 해 높이는 6.5초 이후 밝은 아침으로 이어진다", () => {
  assert.equal(stage(4.5).dawn, 0);
  assert.ok(Math.abs(stage(6.5).dawn - 0.19825) < 0.002);
  assert.equal(stage(11.5).dawn, 1);
  assert.equal(stage(5.8).sun, 0);
  assert.equal(stage(11.8).sun, 1);
  assert.equal(brightDawn(0.19825), 0);
  assert.ok(brightDawn(stage(8.3).dawn) > 0.75 && brightDawn(stage(8.3).dawn) < 0.9);
  assert.equal(brightDawn(stage(9).dawn), 1);
  assert.ok(Math.abs(sunHeight(0) - (-0.13)) < 1e-9);
  assert.ok(Math.abs(sunHeight(0.0377) - (-0.1166165)) < 0.001);
  const y83 = sunHeight(stage(8.3).sun);
  assert.ok(y83 > 0.02, `8.3초 해 높이 ${y83}`);
  const end = Math.asin(sunHeight(1)) * 180 / Math.PI;
  assert.ok(end > 12 && end < 13.5, `최종 고도 ${end}`);
});

test("닉네임은 모바일 8개, 데스크톱 16개까지 두고 겹치면 숨긴다", () => {
  const items = Array.from({ length: 20 }, (_, i) => ({ id: i + 1, nickname: `별${i}`, profile: "star" }));
  const marks = nicknameMarks(items, id => ({ x: 40 + id * 30, y: 200 }), 8);
  assert.equal(marks.length, 8);
  const placed = placeNames(
    [
      { id: 1, nickname: "하나", profile: "star", x: 80, y: 180, width: 72, height: 30 },
      { id: 2, nickname: "둘", profile: "moon", x: 90, y: 186, width: 64, height: 30 },
    ],
    { width: 390, height: 844, obstacles: [{ left: 0, top: 0, right: 390, bottom: 70 }] },
  );
  assert.equal(placed.length, 2);
  assert.ok(placed[0].y < 180);
  assert.ok(placed[1].y > 186);
  const hidden = placeNames(
    [{ id: 3, nickname: "셋", profile: "star", x: 40, y: 40, width: 72, height: 30 }],
    { width: 390, height: 844, obstacles: [{ left: 0, top: 0, right: 390, bottom: 90 }] },
  );
  assert.equal(hidden.length, 0);
});

test("첫 시선은 최근 별이 많은 쪽을 고르고 북쪽을 조금 더 본다", () => {
  const north = openingYaw([
    { azimuth: 8, altitude: 30, createdAt: 3 },
    { azimuth: 350, altitude: 28, createdAt: 2 },
    { azimuth: 170, altitude: 40, createdAt: 1 },
  ]);
  assert.ok(Math.abs(north) < 0.4, `북쪽 시선 ${north}`);
  const east = openingYaw(Array.from({ length: 12 }, (_, i) => ({ azimuth: 80 + i, altitude: 30, createdAt: 20 - i })));
  assert.ok(east > 0.8 && east < 2, `동쪽 시선 ${east}`);
});

test("배경 별은 카메라 변환을 한 번만 적용하고 품질에 따라 그리는 개수를 줄인다", () => {
  const backdrop = readFileSync(new URL("../app/sky/backdrop.ts", import.meta.url), "utf8");
  const scene = readFileSync(new URL("../app/sky/scene.ts", import.meta.url), "utf8");
  const glsl = readFileSync(new URL("../app/sky/glsl.ts", import.meta.url), "utf8");
  assert.match(backdrop, /gl_Position = projectionMatrix \* modelViewMatrix \* vec4\(position, 1\.0\);/);
  assert.doesNotMatch(backdrop, /viewMatrix \* modelViewMatrix/);
  assert.match(backdrop, /background-stars-2027/);
  assert.match(scene, /starGeometry\.setDrawRange\(0, Math\.floor\(starTotal \* \(quality >= 2 \? 1 : quality === 1 \? 0\.65 : 0\.38\)\)\);/);
  assert.match(glsl, /float fbm3\(vec2 p\)/);
  assert.match(glsl, /float rift = exp\(-lane \* lane\);/);
  assert.doesNotMatch(glsl, /vec3 milkyWay\(/);
});

test("저사양 기기는 가장 낮은 품질로 시작한다", () => {
  assert.equal(skyQuality({ deviceMemory: 2, hardwareConcurrency: 8, saveData: false }), 0);
  assert.equal(skyQuality({ deviceMemory: 8, hardwareConcurrency: 2, saveData: false }), 0);
  assert.equal(skyQuality({ deviceMemory: 8, hardwareConcurrency: 8, saveData: true }), 0);
  assert.equal(skyQuality({ deviceMemory: 8, hardwareConcurrency: 8, saveData: false }), 2);
});
