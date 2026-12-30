"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createClock, finalCount, newYear, parseTestTime, remaining, type Clock } from "../lib/clock";
import { canReplay, replayStart, type ReplayScene } from "../lib/replay";
import { durations, timelineTime, type Show, type ShowKind } from "../lib/show";
import { readLocal, writeLocal } from "../lib/visitor";

export type Phase = "wait" | "before" | "show" | "after";

const seenKey = "wish-sky:newyear-2027:seen";
const syncLimit = 1500;

type View = {
  phase: Phase;
  seconds: number;
  count: number | null;
  showAt: number | null;
  testing: boolean;
  replay: ReplayScene | null;
  replayOpen: boolean;
};

/**
 * 해돋이는 오직 시각으로 정합니다. 화면에 보이는 값은 200ms마다 현재 시각에서 다시 계산하고,
 * 3D 장면은 매 프레임 at()으로 같은 시각을 읽습니다.
 */
export function useShow(allowTest: boolean, sceneReady: boolean) {
  const [view, setView] = useState<View>({
    phase: "wait", seconds: 0, count: null, showAt: null, testing: false, replay: null, replayOpen: false,
  });
  const phase = useRef<Phase>("wait");
  const show = useRef<Show | null>(null);
  const clock = useRef<Clock | null>(null);
  const key = useRef(seenKey);
  const ready = useRef(sceneReady);
  const replay = useRef<ReplayScene | null>(null);
  const replayAt = useRef(0);
  const wake = useRef(() => {});

  useEffect(() => {
    ready.current = sceneReady;
    wake.current();
  }, [sceneReady]);

  const finish = useCallback(() => {
    if (phase.current !== "show") return;
    show.current = null;
    phase.current = "after";
    if (replay.current) replay.current = "day";
    else writeLocal(key.current, "1");
    wake.current();
  }, []);

  const look = useCallback((scene: ReplayScene) => {
    const now = clock.current?.now() ?? Date.now();
    if (!canReplay(now) && replay.current === null && phase.current !== "after") return;
    const start = replayStart(scene);
    replay.current = scene;
    replayAt.current = now;
    if (start.kind === "show") {
      show.current = { kind: "full", startedAt: now - start.at * 1000 };
      phase.current = "show";
    } else if (start.kind === "count") {
      show.current = null;
      phase.current = "before";
    } else {
      show.current = null;
      phase.current = "after";
    }
    wake.current();
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(allowTest ? location.search : "");
    const testTime = parseTestTime(params.get("testTime"));
    const seek = Number(params.get("showAt"));
    const seekShow = testTime !== null && Number.isFinite(seek) && seek >= 0 && seek < durations.full;
    if (testTime !== null) key.current = `${seenKey}:test`;
    if (params.get("testReset") === "1") writeLocal(`${seenKey}:test`, null);
    const current = clock.current ??= createClock(testTime);
    let active = true;
    let synced = false;
    let resynced = false;
    let armed = testTime === null;

    function begin(kind: ShowKind, startedAt: number) {
      show.current = { kind, startedAt };
      phase.current = "show";
    }

    function replayNow(now: number) {
      const scene = replay.current;
      if (!scene) return now;
      const start = replayStart(scene);
      if (start.kind === "count") return newYear - start.lead * 1000 + (now - replayAt.current);
      return now;
    }

    function tickReplay(now: number) {
      const scene = replay.current;
      if (!scene) return false;
      const start = replayStart(scene);
      if (start.kind === "count") {
        const fake = replayNow(now);
        if (fake < newYear) {
          show.current = null;
          phase.current = "before";
        } else if (!show.current) {
          begin("full", replayAt.current + start.lead * 1000);
        } else if (now - show.current.startedAt >= durations.full * 1000) {
          finish();
        }
      } else if (start.kind === "show") {
        if (show.current && now - show.current.startedAt >= durations.full * 1000) finish();
      } else {
        show.current = null;
        phase.current = "after";
      }
      return true;
    }

    function tick() {
      if (!active) return;
      if (!armed && ready.current) {
        clock.current = createClock(testTime);
        armed = true;
      }
      const wall = armed ? (clock.current ?? current).now() : (testTime ?? current.now());
      if (phase.current === "wait" && synced) {
        if (seekShow && ready.current && !document.hidden) begin("full", wall - seek * 1000);
        else if (wall - newYear < 0) phase.current = "before";
        else if (readLocal(key.current)) phase.current = "after";
        else if (ready.current && !document.hidden) begin("short", wall);
      } else if (!replay.current && phase.current === "before" && wall - newYear >= 0 && !document.hidden) {
        // 뒤에 두었던 탭으로 한참 뒤에 돌아오면 전체 연출 대신 짧은 버전을 재생합니다.
        if (wall - newYear < durations.full * 1000) begin("full", newYear);
        else begin("short", wall);
      } else if (!tickReplay(wall) && show.current && wall - show.current.startedAt >= durations[show.current.kind] * 1000) {
        finish();
        return;
      } else {
        tickReplay(wall);
      }
      const now = replayNow(wall);
      const late = now - newYear;
      if (!resynced && late < 0 && late > -60_000) {
        resynced = true;
        void current.sync();
      }
      const hold = replay.current ? replayStart(replay.current) : null;
      const next: View = {
        phase: phase.current,
        seconds: Math.ceil(-late / 1000),
        count: phase.current === "before" ? finalCount(now) : null,
        showAt: show.current ? timelineTime(show.current.kind, (wall - show.current.startedAt) / 1000) : null,
        testing: testTime !== null,
        replay: replay.current,
        replayOpen: canReplay(wall) || replay.current !== null,
      };
      if (hold?.kind === "hold") next.count = null;
      setView(prev => prev.phase === next.phase && prev.seconds === next.seconds && prev.count === next.count
        && prev.showAt === next.showAt && prev.testing === next.testing && prev.replay === next.replay && prev.replayOpen === next.replayOpen
        ? prev : next);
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
    const wall = clock.current?.now() ?? 0;
    const playing = show.current;
    const hold = replay.current ? replayStart(replay.current) : null;
    return {
      show: playing ? timelineTime(playing.kind, (wall - playing.startedAt) / 1000) : null,
      dawn: hold?.kind === "hold" ? hold.dawn : phase.current === "after" ? 1 : 0,
    };
  }, []);

  const left = view.phase === "before" && !view.replay ? remaining(newYear - view.seconds * 1000) : null;
  return {
    phase: view.phase,
    showAt: view.showAt,
    count: view.count,
    testing: view.testing,
    replay: view.replay,
    replayOpen: view.replayOpen,
    left,
    at,
    skip: finish,
    look,
  };
}
