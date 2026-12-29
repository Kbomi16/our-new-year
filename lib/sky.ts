import type { Draft, Wish, WishPage, WishRow } from "./wishes";
import { publicColumns, toWish } from "./wishes";
import type { MineState } from "./mine";
import type { SkySource, SkyStore } from "./store";
import { skyClient } from "./supabase";

export const source: SkySource = {
  async page(before, size): Promise<WishPage> {
    const client = skyClient();
    if (!client) throw new Error("supabase");
    // before 조건을 걸면 개수도 그 범위만 세므로 첫 페이지의 개수만 전체 개수입니다.
    let query = client.from("wishes").select(publicColumns, before === null ? { count: "exact" } : undefined)
      .order("id", { ascending: false }).limit(size);
    if (before !== null) query = query.lt("id", before);
    const { data, error, count } = await query;
    if (error) throw error;
    const items = (data as WishRow[]).map(toWish);
    return { items, total: count ?? items.length };
  },
  async byIds(ids): Promise<Wish[]> {
    const client = skyClient();
    if (!client) throw new Error("supabase");
    const { data, error } = await client.from("wishes").select(publicColumns).in("id", ids);
    if (error) throw error;
    return (data as WishRow[]).map(toWish);
  },
};

const pollGap = 4000;
const fullEvery = 60_000;

/** 실시간 신호와 4초 주기 조회로 하늘을 맞춥니다. 돌려준 함수를 부르면 모두 정리합니다. */
export function watchSky(store: SkyStore) {
  const client = skyClient();
  const pending = new Set<number>();
  let batch: ReturnType<typeof setTimeout> | undefined;
  let lastFull = Date.now();
  void store.full();

  function tick() {
    if (document.hidden) return;
    if (Date.now() - lastFull > fullEvery) {
      lastFull = Date.now();
      void store.full();
    } else {
      void store.poll();
    }
  }
  const timer = setInterval(tick, pollGap);
  document.addEventListener("visibilitychange", tick);
  window.addEventListener("online", tick);

  // 실시간 내용은 화면에 쓰지 않고, 바뀐 소원의 id만 모아 공개 열을 다시 조회합니다.
  function signal(payload: { new: { id?: number } }) {
    const id = payload.new?.id;
    if (typeof id === "number") pending.add(id);
    batch ??= setTimeout(() => {
      batch = undefined;
      const ids = [...pending].slice(-100);
      pending.clear();
      if (ids.length) void store.refresh(ids);
    }, 250);
  }
  const channel = client?.channel("wishes")
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "wishes" }, signal)
    .on("postgres_changes", { event: "UPDATE", schema: "public", table: "wishes" }, signal)
    .subscribe(status => { if (status === "SUBSCRIBED") void store.poll(); });

  return () => {
    clearInterval(timer);
    clearTimeout(batch);
    document.removeEventListener("visibilitychange", tick);
    window.removeEventListener("online", tick);
    if (channel) void client?.removeChannel(channel);
  };
}

/** 화면에 그대로 보여 줘도 되는 서버 오류입니다. */
export class SkyError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function send(path: string, method: string, body: unknown): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(path, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  } catch {
    throw new SkyError("연결이 끊겼어요. 적은 내용은 그대로 있으니 다시 시도해 주세요.", 0);
  }
  const payload = await response.json().catch(() => null) as { error?: string } | null;
  if (!response.ok || !payload) {
    throw new SkyError(payload?.error ?? "저장하지 못했어요. 잠시 후 다시 시도해 주세요.", response.status);
  }
  return payload;
}

export async function loadMine(visitor: string) {
  return await send("/api/wishes/mine", "POST", { visitor }) as MineState;
}

export async function addWish(draft: Draft, visitor: string) {
  return (await send("/api/wishes", "POST", { ...draft, visitor }) as { wish: Wish }).wish;
}

export async function updateWish(draft: Draft) {
  return (await send("/api/wishes", "PATCH", draft) as { wish: Wish }).wish;
}

export async function sendSparkle(wishId: number, visitor: string) {
  return await send("/api/wishes/sparkles", "POST", { wishId, visitor }) as { sparkleCount: number; already?: boolean };
}

export async function loadSparkleStatus(wishId: number, visitor: string) {
  return await send("/api/wishes/sparkles/status", "POST", { wishId, visitor }) as { sent: boolean };
}
