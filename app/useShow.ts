"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createClock, finalCount, newYear, parseTestTime, remaining, type Clock } from "../lib/clock";
import { durations, timelineTime, type Show, type ShowKind } from "../lib/show";
import { readLocal, writeLocal } from "../lib/visitor";

export type Phase = "wait" | "before" | "show" | "after";

const seenKey = "haedoji-wish:newyear-2027:seen";
const syncLimit = 1500;

type View = { phase: Phase; seconds: number; count: number | null; kind: ShowKind | null; testing: boolean };

/**
 * 해돋이는 오직 시각으로 정합니다. 화면에 보이는 값은 200ms마다 현재 시각에서 다시 계산하고,
 * 3D 장면은 매 프레임 at()으로 같은 시각을 읽습니다.
 */
export function useShow(allowTest: boolean, sceneReady: boolean) {
  const [view, setView] = useState<View>({ phase: "wait", seconds: 0, count: null, kind: null, testing: false });
  const phase = useRef<Phase>("wait");
  const show = useRef<Show | null>(null);
  const clock = useRef<Clock | null>(null);
  const key = useRef(seenKey);
  const ready = useRef(sceneReady);
  const wake = useRef(() => {});

  useEffect(() => {
    ready.current = sceneReady;
    wake.current();
  }, [sceneReady]);

  const finish = useCallback(() => {
    if (phase.current !== "show") return;
    show.current = null;
    phase.current = "after";
    writeLocal(key.current, "1");
    wake.current();
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(allowTest ? location.search : "");
    const testTime = parseTestTime(params.get("testTime"));
    if (testTime !== null) key.current = `${seenKey}:test`;
    if (params.get("testReset") === "1") writeLocal(`${seenKey}:test`, null);
    const current = clock.current ??= createClock(testTime);
    let active = true;
    let synced = false;
    let resynced = false;

    function begin(kind: ShowKind, startedAt: number) {
      show.current = { kind, startedAt };
      phase.current = "show";
    }

    function tick() {
      if (!active) return;
      const now = current.now();
      const late = now - newYear;
      if (phase.current === "wait" && synced) {
        if (late < 0) phase.current = "before";
        else if (readLocal(key.current)) phase.current = "after";
        else if (ready.current && !document.hidden) begin("short", now);
      } else if (phase.current === "before" && late >= 0 && !document.hidden) {
        // 뒤에 두었던 탭으로 한참 뒤에 돌아오면 전체 연출 대신 짧은 버전을 재생합니다.
        if (late < durations.full * 1000) begin("full", newYear);
        else begin("short", now);
      } else if (show.current && now - show.current.startedAt >= durations[show.current.kind] * 1000) {
        finish();
        return;
      }
      if (!resynced && late < 0 && late > -60_000) {
        resynced = true;
        void current.sync();
      }
      const next: View = {
        phase: phase.current,
        seconds: Math.ceil(-late / 1000),
        count: phase.current === "before" ? finalCount(now) : null,
        kind: show.current?.kind ?? null,
        testing: testTime !== null,
      };
      setView(prev => prev.phase === next.phase && prev.seconds === next.seconds && prev.count === next.count
        && prev.testing === next.testing ? prev : next);
    }
    wake.current = tick;

    const limit = setTimeout(() => { synced = true; tick(); }, syncLimit);
    void current.sync().then(() => { synced = true; tick(); });
    const timer = setInterval(tick, 200);
    function visible() {
      if (document.hidden) return;
      // 연출 도중에는 시각이 튀지 않게 그대로 둡니다.
      if (phase.current === "show") tick();
      else void current.sync().then(tick);
    }
    document.addEventListener("visibilitychange", visible);
    return () => {
      active = false;
      clearTimeout(limit);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [allowTest, finish]);

  /** 3D 장면이 매 프레임 읽는 값입니다. */
  const at = useCallback(() => {
    const now = clock.current?.now() ?? 0;
    const playing = show.current;
    const count = phase.current === "before" ? finalCount(now) : null;
    return {
      show: playing ? timelineTime(playing.kind, (now - playing.startedAt) / 1000) : null,
      dawn: phase.current === "after" ? 1 : 0,
      bright: count === null ? 0 : (11 - count) / 10,
    };
  }, []);

  const left = view.phase === "before" ? remaining(newYear - view.seconds * 1000) : null;
  return { phase: view.phase, kind: view.kind, count: view.count, testing: view.testing, left, at, skip: finish };
}
