import type { Wish, WishPage } from "./wishes.ts";

export type SkySource = {
  /** id가 before보다 작은 소원을 최신순으로 size개까지, 삭제되지 않은 전체 개수와 함께 가져옵니다. */
  page: (before: number | null, size: number) => Promise<WishPage>;
  byIds: (ids: number[]) => Promise<Wish[]>;
};

export type Sky = {
  /** 최신순 */
  items: Wish[];
  total: number;
  /** 첫 전체 조회가 끝났는지 */
  ready: boolean;
  offline: boolean;
};

export const fullPage = 500;
export const recentPage = 60;
const fullGap = 8000;

export const emptySky: Sky = { items: [], total: 0, ready: false, offline: false };

function same(a: Wish | undefined, b: Wish) {
  return a !== undefined && a.nickname === b.nickname && a.memo === b.memo && a.profile === b.profile && a.sparkleCount === b.sparkleCount;
}

function keepSparkles(previous: Wish | undefined, next: Wish): Wish {
  const sparkleCount = Math.max(previous?.sparkleCount ?? 0, next.sparkleCount ?? 0);
  return sparkleCount === next.sparkleCount ? next : { ...next, sparkleCount };
}

/**
 * 하늘의 모든 소원을 id로 하나씩만 들고 있습니다.
 * 평소에는 최신 변경만 받고, 개수가 맞지 않으면 삭제가 있었다고 보고 전체를 다시 맞춥니다.
 */
export class SkyStore {
  private map = new Map<number, Wish>();
  private sky = emptySky;
  private listeners = new Set<() => void>();
  private queue: Promise<void> = Promise.resolve();
  private polling = false;
  private lastFull = -Infinity;
  /** 조회하는 사이에 이 브라우저가 직접 바꾼 소원입니다. 늦게 도착한 옛 응답이 덮지 못하게 합니다. */
  private touched = new Set<number>();
  private source: SkySource;
  private now: () => number;

  constructor(source: SkySource, now: () => number = Date.now) {
    this.source = source;
    this.now = now;
  }

  get = () => this.sky;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  /** 저장 응답으로 받은 내 소원을 바로 반영합니다. */
  put(wish: Wish) {
    this.touched.add(wish.id);
    this.map.set(wish.id, keepSparkles(this.map.get(wish.id), wish));
    this.publish({});
  }

  /** 반짝 보내기 응답의 개수를 반영합니다. 더 작은 수로는 되돌리지 않습니다. */
  setSparkles(id: number, count: number) {
    const current = this.map.get(id);
    if (!current) return;
    const sparkleCount = Math.max(current.sparkleCount, count);
    if (sparkleCount === current.sparkleCount) return;
    this.touched.add(id);
    this.map.set(id, { ...current, sparkleCount });
    this.publish({});
  }

  full() {
    return this.run(() => this.loadAll());
  }

  poll() {
    if (this.polling) return this.queue;
    this.polling = true;
    return this.run(async () => {
      try {
        if (!this.sky.ready) await this.loadAll();
        else await this.loadRecent();
      } finally {
        this.polling = false;
      }
    });
  }

  /** 실시간 신호로 받은 id의 공개 열을 다시 조회합니다. */
  refresh(ids: number[]) {
    return this.run(async () => {
      if (!this.sky.ready) return this.loadAll();
      const found = await this.source.byIds(ids);
      const alive = new Set(found.map(item => item.id));
      let changed = this.merge(found);
      for (const id of ids) {
        if (!alive.has(id) && !this.touched.has(id)) changed = this.map.delete(id) || changed;
      }
      this.publish({ offline: false }, changed);
    });
  }

  private run(task: () => Promise<void>) {
    this.queue = this.queue.then(async () => {
      this.touched.clear();
      try {
        await task();
      } catch {
        this.publish({ offline: true }, false);
      }
    });
    return this.queue;
  }

  private merge(items: Wish[]) {
    let changed = false;
    for (const item of items) {
      const next = keepSparkles(this.map.get(item.id), item);
      if (this.touched.has(item.id) || same(this.map.get(item.id), next)) continue;
      this.map.set(item.id, next);
      changed = true;
    }
    return changed;
  }

  private async loadRecent() {
    let changed = false;
    let before: number | null = null;
    let total = 0;
    for (;;) {
      const page: WishPage = await this.source.page(before, recentPage);
      if (before === null) total = page.total;
      const last = page.items.at(-1);
      const met = !last || page.items.length < recentPage || this.map.has(last.id);
      changed = this.merge(page.items) || changed;
      if (met) break;
      before = last.id;
    }
    this.publish({ offline: false }, changed);
    if (this.map.size !== total && this.now() - this.lastFull >= fullGap) await this.loadAll();
  }

  private async loadAll() {
    this.lastFull = this.now();
    const seen = new Set<number>();
    let before: number | null = null;
    for (;;) {
      const page: WishPage = await this.source.page(before, fullPage);
      for (const item of page.items) seen.add(item.id);
      const changed = this.merge(page.items);
      if (!this.sky.ready) this.publish({ offline: false, total: Math.max(page.total, this.map.size) }, changed);
      const last = page.items.at(-1);
      if (!last || page.items.length < fullPage) break;
      before = last.id;
    }
    let removed = false;
    for (const id of this.map.keys()) {
      if (!seen.has(id) && !this.touched.has(id)) {
        this.map.delete(id);
        removed = true;
      }
    }
    this.publish({ ready: true, offline: false }, removed || this.sky.items.length !== this.map.size || !this.sky.ready);
  }

  private publish(patch: Partial<Sky>, changed = true) {
    const offline = patch.offline ?? this.sky.offline;
    const ready = patch.ready ?? this.sky.ready;
    if (!changed && offline === this.sky.offline && ready === this.sky.ready && patch.total === undefined) return;
    this.sky = {
      items: changed ? [...this.map.values()].sort((a, b) => b.id - a.id) : this.sky.items,
      total: patch.total ?? this.map.size,
      ready,
      offline,
    };
    for (const listener of this.listeners) listener();
  }
}
