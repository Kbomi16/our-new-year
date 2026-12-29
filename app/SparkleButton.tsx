"use client";

import { useEffect, useState } from "react";
import { loadSparkleStatus, sendSparkle, SkyError } from "../lib/sky";
import { visitorId } from "../lib/visitor";

export default function SparkleButton({ wishId, count, mine, enabled, onCount, onSent, notify }: {
  wishId: number; count: number; mine: boolean; enabled: boolean;
  onCount: (count: number) => void; onSent: (id: number) => void; notify: (message: string) => void;
}) {
  const [sent, setSent] = useState(false);
  const [checking, setChecking] = useState(!mine && enabled);
  const [sending, setSending] = useState(false);
  const [burst, setBurst] = useState(false);

  useEffect(() => {
    if (mine || !enabled) return;
    let active = true;
    loadSparkleStatus(wishId, visitorId()).then(status => {
      if (active) setSent(status.sent);
    }).catch(() => {}).finally(() => {
      if (active) setChecking(false);
    });
    return () => { active = false; };
  }, [wishId, mine, enabled]);

  async function send() {
    if (!enabled || sent || sending || checking) return;
    setSending(true);
    setBurst(true);
    onSent(wishId);
    window.setTimeout(() => setBurst(false), 1200);
    try {
      const result = await sendSparkle(wishId, visitorId());
      onCount(result.sparkleCount);
      setSent(true);
    } catch (reason) {
      notify(reason instanceof SkyError ? reason.message : "반짝을 보내지 못했어요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className={`sparkle ${burst ? "burst" : ""}`}>
      <p>{mine ? `반짝 ${count.toLocaleString("ko-KR")}개를 받았어요` : `받은 반짝 ${count.toLocaleString("ko-KR")}개`}</p>
      {!mine &&
        <button className={`${sent ? "secondary" : "primary"}${sending || checking ? " pending" : ""}`} type="button"
          disabled={!enabled || sent || sending || checking} onClick={() => { void send(); }}>
          {(sending || checking) && <i className="spinner" aria-hidden="true" />}
          {sent ? "반짝을 보냈어요" : sending ? "보내는 중..." : checking ? "확인 중..." : "반짝 보내기"}
        </button>}
    </div>
  );
}
