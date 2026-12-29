import test from "node:test";
import assert from "node:assert/strict";
import { fakeWishes } from "../lib/fake.ts";
import { fullPage, SkyStore } from "../lib/store.ts";

function wish(id, memo = "소원") {
  return {
    id, nickname: `n${id}`, memo, createdAt: id,
    azimuth: 10, altitude: 30, size: 1, brightness: 0.7, twinkleSeed: id, tint: "white", sparkleCount: 0, profile: "star",
  };
}

/** DB처럼 최신순 페이지와 개수를 돌려주는 메모리 저장소입니다. */
function setup(count) {
  const rows = new Map(Array.from({ length: count }, (_, i) => [i + 1, wish(i + 1)]));
  const calls = { page: 0 };
  let now = 0;
  const source = {
    async page(before, size) {
      calls.page++;
      const all = [...rows.values()].sort((a, b) => b.id - a.id);
      return { items: all.filter(row => before === null || row.id < before).slice(0, size), total: all.length };
    },
    byIds: async ids => ids.flatMap(id => rows.get(id) ?? []),
  };
  return { rows, calls, source, store: new SkyStore(source, () => now), tick: ms => { now += ms; } };
}

test("행 수 제한을 넘어도 나누어 모두 불러온다", async () => {
  const { store, calls } = setup(fullPage * 2 + 7);
  await store.full();
  const sky = store.get();
  assert.equal(sky.items.length, fullPage * 2 + 7);
  assert.equal(sky.total, sky.items.length);
  assert.equal(new Set(sky.items.map(item => item.id)).size, sky.items.length);
  assert.equal(sky.items[0].id, fullPage * 2 + 7);
  assert.ok(sky.ready);
  assert.equal(calls.page, 3);
});

test("평소에는 최신 페이지만 받고 새 별과 수정을 반영한다", async () => {
  const { store, rows, calls } = setup(300);
  await store.full();
  const before = store.get();
  await store.poll();
  assert.equal(store.get(), before, "바뀐 것이 없으면 같은 값을 돌려준다");
  for (let id = 301; id <= 450; id++) rows.set(id, wish(id));
  rows.set(299, wish(299, "고침"));
  calls.page = 0;
  await store.poll();
  assert.equal(store.get().total, 450);
  assert.ok(calls.page <= 4);
  await store.refresh([299]);
  assert.equal(store.get().items.find(item => item.id === 299).memo, "고침");
});

test("저장 응답과 실시간 신호가 모두 와도 한 번만 남는다", async () => {
  const { store, rows } = setup(3);
  await store.full();
  rows.set(4, wish(4));
  store.put(wish(4));
  await Promise.all([store.refresh([4]), store.poll()]);
  assert.deepEqual(store.get().items.map(item => item.id), [4, 3, 2, 1]);
});

test("실시간으로 오지 않는 삭제는 개수가 어긋난 것으로 알아챈다", async () => {
  const { store, rows, tick } = setup(100);
  await store.full();
  tick(10_000);
  rows.delete(2);
  await store.poll();
  assert.equal(store.get().total, 99);
  assert.ok(!store.get().items.some(item => item.id === 2));
});

test("조회하는 사이에 내가 남긴 별을 옛 응답이 지우지 않는다", async () => {
  const { store, source } = setup(3);
  await store.full();
  const page = source.page;
  source.page = async (...args) => {
    const result = await page(...args);
    store.put(wish(9, "방금"));
    return result;
  };
  await store.full();
  assert.equal(store.get().items[0].memo, "방금");
});

test("연결이 끊기면 알리고 다시 이어지면 되돌린다", async () => {
  const { store, source } = setup(2);
  const page = source.page;
  source.page = async () => { throw new Error("offline"); };
  await store.poll();
  assert.deepEqual([store.get().offline, store.get().ready], [true, false]);
  source.page = page;
  await store.poll();
  assert.deepEqual([store.get().offline, store.get().total], [false, 2]);
});

test("성능 확인용 별은 id가 겹치지 않는다", () => {
  assert.equal(new Set(fakeWishes(300).map(item => item.id)).size, 300);
});

test("프로필만 바뀌어도 화면 데이터가 갱신된다", async () => {
  const { store, rows } = setup(2);
  await store.full();
  rows.set(2, { ...wish(2), profile: "moon" });
  await store.refresh([2]);
  assert.equal(store.get().items.find(item => item.id === 2).profile, "moon");
});

test("반짝 개수만 바뀌어도 화면 데이터가 갱신되고 늦게 온 작은 수는 덮지 않는다", async () => {
  const { store, rows } = setup(2);
  await store.full();
  rows.set(2, { ...wish(2), sparkleCount: 3 });
  await store.refresh([2]);
  assert.equal(store.get().items.find(item => item.id === 2).sparkleCount, 3);
  store.setSparkles(2, 5);
  assert.equal(store.get().items.find(item => item.id === 2).sparkleCount, 5);
  rows.set(2, { ...wish(2), sparkleCount: 4 });
  await store.refresh([2]);
  assert.equal(store.get().items.find(item => item.id === 2).sparkleCount, 5);
});
