"use client";

import { useEffect, useSyncExternalStore } from "react";
import { recentHoldMs, recentLabel } from "../lib/engage";

let stamp = 0;

function subscribe(notify: () => void) {
  const timer = window.setInterval(() => {
    stamp = Date.now();
    notify();
  }, 30_000);
  return () => window.clearInterval(timer);
}

function currentTime() {
  if (!stamp) stamp = Date.now();
  return stamp;
}

export default function RecentStar({ id, nickname, createdAt, open, hide }: {
  id: number; nickname: string; createdAt: number; open: (id: number) => void; hide: () => void;
}) {
  const now = useSyncExternalStore(subscribe, currentTime, () => createdAt);
  useEffect(() => {
    const timer = window.setTimeout(hide, recentHoldMs);
    return () => window.clearTimeout(timer);
  }, [id, hide]);
  return (
    <button className="recent" type="button" onClick={() => open(id)}>
      <span>{recentLabel(nickname, createdAt, now)}</span>
    </button>
  );
}
