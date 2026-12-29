"use client";

import { useEffect, useState } from "react";
import { watchPresence } from "../lib/presence";

/** 연결 전이거나 오류면 null입니다. 관리자 화면에서는 쓰지 않습니다. */
export function usePresence(enabled: boolean) {
  const [count, setCount] = useState<number | null>(null);
  useEffect(() => {
    if (!enabled) return;
    return watchPresence(setCount);
  }, [enabled]);
  return enabled ? count : null;
}
