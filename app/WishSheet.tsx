"use client";

import { useEffect, useRef } from "react";
import { formatDay } from "../lib/format";
import type { Wish } from "../lib/wishes";
import Avatar from "./Avatar";
import Button from "./Button";
import KeywordCard, { useKeywordPoster } from "./KeywordCard";
import Sheet from "./Sheet";
import SparkleCount, { SparkleLayer, useSparkle } from "./SparkleButton";

function pointOf(wishId: number, project?: (id: number) => { x: number; y: number } | null, canvas?: () => HTMLCanvasElement | null) {
  const star = project?.(wishId) ?? null;
  const element = canvas?.() ?? null;
  if (star && element) {
    const rect = element.getBoundingClientRect();
    const x = rect.left + star.x;
    const y = rect.top + star.y;
    const sheet = document.querySelector("dialog.sheet")?.getBoundingClientRect();
    if (!sheet || y < sheet.top - 8) return { x, y };
  }
  const count = document.querySelector("[data-sparkle-count]");
  if (!count) return null;
  const box = count.getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
}

export default function WishSheet({
  item, close, onBack, mine, editable, hung, dawn, waiting, sparkle, focusKeyword,
  onCount, onFlash, notify, save, shareMine, edit, join, project, canvas,
}: {
  item: Wish; close: () => void; onBack?: () => void;
  mine: boolean; editable: boolean; hung: boolean; dawn: boolean; waiting: boolean; sparkle: boolean; focusKeyword: boolean;
  onCount: (count: number) => void; onFlash: (id: number) => void; notify: (message: string) => void;
  save: (file?: File) => Promise<void>; shareMine?: () => void; edit?: () => void; join?: () => void;
  project?: (id: number) => { x: number; y: number } | null; canvas?: () => HTMLCanvasElement | null;
}) {
  const keyword = useRef<HTMLDivElement>(null);
  const primary = useRef<HTMLButtonElement>(null);
  const status = useRef<HTMLSpanElement>(null);
  const poster = useKeywordPoster(dawn ? item.id : null);
  const spark = useSparkle({
    wishId: item.id, count: item.sparkleCount, mine, enabled: sparkle,
    onCount, onFlash, notify,
    countPoint: () => pointOf(item.id, project, canvas),
  });

  useEffect(() => {
    if (!focusKeyword) return;
    const body = keyword.current?.closest(".sheet-body");
    if (!(body instanceof HTMLElement) || !keyword.current) return;
    body.scrollTop = keyword.current.offsetTop - 8;
  }, [focusKeyword]);

  useEffect(() => {
    if (!spark.announce || spark.sending) return;
    spark.consumeAnnounce();
    if (primary.current) primary.current.focus();
    else status.current?.focus();
  }, [spark]);

  async function saveKeyword() {
    const file = await poster.fileFor();
    await save(file);
  }
  async function shareKeyword() {
    const made = await poster.share();
    if (!navigator.canShare?.({ files: [made] })) await save(made);
  }

  const canSparkle = !mine && sparkle && !spark.sent;
  const actions: { label: string; variant: "primary" | "ghost" | "text"; run: () => void; spark?: boolean }[] = [];
  if (!dawn) {
    if (mine && editable) {
      if (shareMine) actions.push({ label: "내 별 공유하기", variant: "primary", run: shareMine });
      if (edit) actions.push({ label: "내 소원 수정하기", variant: "text", run: edit });
    } else if (!mine) {
      if (canSparkle) actions.push({ label: spark.sending ? "보내는 중..." : spark.checking ? "확인 중..." : "반짝 보내기", variant: "primary", run: () => {}, spark: true });
      if (!hung && join) actions.push({ label: "나도 남길래요", variant: canSparkle ? "text" : "primary", run: join });
    }
  } else if (mine) {
    if (editable) {
      actions.push({ label: "키워드 공유하기", variant: "primary", run: () => { void shareKeyword(); } });
      actions.push({ label: "이미지 저장", variant: "ghost", run: () => { void saveKeyword(); } });
      if (edit) actions.push({ label: "내 소원 수정하기", variant: "ghost", run: edit });
    } else {
      actions.push({ label: "키워드 공유하기", variant: "primary", run: () => { void shareKeyword(); } });
      actions.push({ label: "이미지 저장", variant: "ghost", run: () => { void saveKeyword(); } });
    }
  } else if (canSparkle) {
    actions.push({ label: spark.sending ? "보내는 중..." : spark.checking ? "확인 중..." : "반짝 보내기", variant: "primary", run: () => {}, spark: true });
    if (!hung && join) {
      actions.push({ label: "키워드 공유하기", variant: "ghost", run: () => { void shareKeyword(); } });
      actions.push({ label: "나도 남길래요", variant: "ghost", run: join });
    } else {
      actions.push({ label: "이미지 저장", variant: "ghost", run: () => { void saveKeyword(); } });
      actions.push({ label: "키워드 공유하기", variant: "ghost", run: () => { void shareKeyword(); } });
    }
  } else if (!hung && join) {
    actions.push({ label: "나도 남길래요", variant: "primary", run: join });
    actions.push({ label: "이미지 저장", variant: "ghost", run: () => { void saveKeyword(); } });
    actions.push({ label: "키워드 공유하기", variant: "ghost", run: () => { void shareKeyword(); } });
  } else {
    actions.push({ label: "키워드 공유하기", variant: "primary", run: () => { void shareKeyword(); } });
    actions.push({ label: "이미지 저장", variant: "ghost", run: () => { void saveKeyword(); } });
  }

  function send(event: { currentTarget: HTMLButtonElement; clientX: number; clientY: number; detail: number }) {
    const button = event.currentTarget;
    const box = button.getBoundingClientRect();
    const origin = event.detail === 0 ? { x: box.left + box.width / 2, y: box.top + box.height / 2 } : { x: event.clientX, y: event.clientY };
    spark.launch(origin);
  }

  return (
    <>
      <Sheet close={close} onBack={onBack}
        title={
          <span className="wish-head">
            <Avatar profile={item.profile} nickname={item.nickname} />
            <span><strong>{item.nickname} 님</strong><time dateTime={new Date(item.createdAt).toISOString()}>{formatDay(item.createdAt)}</time></span>
          </span>
        }
        footer={actions.length > 0 &&
          <div className="sheet-actions" key={`${spark.sent}-${canSparkle}`}>
            {actions.map((action, index) => action.spark
              ? <Button key="sparkle" ref={index === 0 ? primary : undefined} variant={action.variant}
                aria-busy={spark.sending || spark.checking} aria-disabled={spark.sending || spark.checking}
                onClick={event => send(event)}>{action.label}</Button>
              : <Button key={action.label} ref={index === 0 ? primary : undefined} variant={action.variant}
                disabled={dawn && (action.label === "이미지 저장" || action.label === "키워드 공유하기") && !poster.ready}
                onClick={action.run}>{action.label}</Button>)}
          </div>}>
        <p className="wish-memo">{item.memo}</p>
        <SparkleCount count={spark.shown} mine={mine} sent={spark.sent} rolling={spark.rolling} />
        {spark.sent && !mine && <span ref={status} className="sr-only" tabIndex={-1} aria-live="polite">반짝을 보냈어요</span>}
        {dawn &&
          <div ref={keyword}>
            <KeywordCard wishId={item.id} title={mine && focusKeyword ? "내 별의 2027년 키워드" : "2027년 이 별의 키워드"} />
          </div>}
        {waiting &&
          <div className="keyword">
            <p>0시가 되면 이 별의 새해 키워드가 열려요</p>
          </div>}
      </Sheet>
      <SparkleLayer flight={spark.flight} stop={spark.stop} />
    </>
  );
}
