"use client";

import { useEffect, useRef, useState } from "react";
import { loadSparkleStatus, sendSparkle, SkyError } from "../lib/sky";
import { sparkleGate } from "../lib/sparkle";
import { visitorId } from "../lib/visitor";
import SparkleFlight, { type Flight } from "./SparkleFlight";

function calmNow() {
  return matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function buzz(ms: number) {
  if (calmNow() || typeof navigator.vibrate !== "function") return;
  try { navigator.vibrate(ms); } catch { /* iOS Safari에는 진동이 없습니다. */ }
}

export function useSparkle({ wishId, count, mine, enabled, onCount, onFlash, notify, countPoint }: {
  wishId: number; count: number; mine: boolean; enabled: boolean;
  onCount: (count: number) => void; onFlash: (id: number) => void; notify: (message: string) => void;
  countPoint: () => { x: number; y: number } | null;
}) {
  const [sent, setSent] = useState(false);
  const [checking, setChecking] = useState(!mine && enabled);
  const [sending, setSending] = useState(false);
  const [shown, setShown] = useState(count);
  const [rolling, setRolling] = useState(false);
  const [live, setLive] = useState("");
  const [announce, setAnnounce] = useState(false);
  const [flight, setFlight] = useState<Flight | null>(null);
  const [stop, setStop] = useState(0);
  const result = useRef<{ sparkleCount: number; already?: boolean } | null>(null);
  const failed = useRef(false);
  const arrived = useRef(false);
  const revealed = useRef(false);
  const active = useRef(true);

  useEffect(() => {
    active.current = true;
    return () => { active.current = false; setFlight(null); };
  }, []);

  useEffect(() => {
    if (mine || !enabled) return;
    let liveCheck = true;
    loadSparkleStatus(wishId, visitorId()).then(status => {
      if (liveCheck) setSent(status.sent);
    }).catch(() => {}).finally(() => {
      if (liveCheck) setChecking(false);
    });
    return () => { liveCheck = false; };
  }, [wishId, mine, enabled]);

  const display = rolling || sending ? shown : count;

  function clearFlight() {
    setStop(value => value + 1);
    setFlight(null);
  }

  function reveal(next: number, already: boolean) {
    if (revealed.current) return;
    revealed.current = true;
    onCount(next);
    setSent(true);
    if (already || calmNow()) {
      setShown(next);
      setRolling(false);
      setSending(false);
      setLive(already ? "" : "반짝을 보냈어요");
      setAnnounce(!already);
      sparkleGate.finish(performance.now(), false);
      return;
    }
    onFlash(wishId);
    buzz(12);
    window.setTimeout(() => {
      setRolling(true);
      window.setTimeout(() => {
        setShown(next);
        setRolling(false);
        setSending(false);
        setLive("반짝을 보냈어요");
        setAnnounce(true);
        sparkleGate.finish(performance.now(), false);
      }, 220);
    }, 320);
  }

  function launch(origin: { x: number; y: number }) {
    const now = performance.now();
    if (!sparkleGate.canStart(now, { sent, checking, sending, enabled }) || !sparkleGate.start(now)) return;
    failed.current = false;
    arrived.current = false;
    revealed.current = false;
    result.current = null;
    setShown(count);
    setSending(true);
    setLive("");
    buzz(10);
    const reduced = calmNow();
    setFlight({
      id: wishId,
      from: origin,
      reduced,
      to: () => countPoint(),
      onArrive: () => {
        arrived.current = true;
        const next = result.current;
        if (!next || failed.current) return Boolean(failed.current);
        if (next.already) {
          reveal(next.sparkleCount, true);
          return true;
        }
        reveal(next.sparkleCount, false);
        return true;
      },
      onDone: () => setFlight(null),
    });
    sendSparkle(wishId, visitorId()).then(next => {
      result.current = next;
      if (!active.current) {
        onCount(next.sparkleCount);
        sparkleGate.finish(performance.now(), false);
        return;
      }
      if (arrived.current && !failed.current) reveal(next.sparkleCount, Boolean(next.already));
    }).catch(reason => {
      failed.current = true;
      if (active.current) {
        clearFlight();
        setSending(false);
        notify(reason instanceof SkyError ? reason.message : "반짝을 보내지 못했어요. 잠시 후 다시 시도해 주세요.");
      }
      sparkleGate.finish(performance.now(), true);
    });
  }

  function consumeAnnounce() { setAnnounce(false); }
  return { sent, checking, sending, shown: display, rolling, live, flight, stop, launch, announce, consumeAnnounce };
}

export default function SparkleCount({ count, mine, sent, rolling }: {
  count: number; mine: boolean; sent: boolean; rolling: boolean;
}) {
  return (
    <p className={`sparkle-count${rolling ? " roll" : ""}`} data-sparkle-count="">
      {mine ? `반짝 ${count.toLocaleString("ko-KR")}개를 받았어요` : `받은 반짝 ${count.toLocaleString("ko-KR")}개`}
      {sent && !mine && <span className="sparkle-sent">반짝을 보냈어요</span>}
    </p>
  );
}

export function SparkleLayer({ flight, stop }: { flight: Flight | null; stop: number }) {
  return <SparkleFlight flight={flight} stop={stop} />;
}
