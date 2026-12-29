"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { keywordFor } from "../lib/keywords";
import { makeMyWishPoster } from "../lib/poster";
import { defaultShareText, shareTemplates, shareUrl, threadsUrl } from "../lib/share";
import type { Wish } from "../lib/wishes";
import Button from "./Button";
import ShareChoices from "./ShareChoices";
import Sheet from "./Sheet";

function aborted(error: unknown) {
  return error instanceof DOMException && error.name === "AbortError";
}

export default function SuccessSheet({ wish, dawn, total, close, onBack, save, prepare }: {
  wish: Wish; dawn: boolean; total: number; close: () => void; onBack?: () => void;
  save: (file?: File) => Promise<void>; prepare?: Promise<File> | null;
}) {
  const templates = useMemo(() => shareTemplates({
    dawn, total, wishId: wish.id, memo: wish.memo, editable: true, keyword: keywordFor(wish.id).word,
  }), [dawn, total, wish.id, wish.memo]);
  const [selected, setSelected] = useState(() => {
    const text = defaultShareText({ dawn, total, wishId: wish.id, memo: wish.memo, editable: true });
    return templates.find(item => item.text === text)?.id ?? templates[0]?.id ?? "invite";
  });
  const [file, setFile] = useState<File>();
  const [preview, setPreview] = useState("");
  const [waiting, setWaiting] = useState(true);
  const url = useRef("");
  const text = templates.find(item => item.id === selected)?.text ?? templates[0]?.text ?? "";
  const canShareFile = Boolean(file && typeof navigator !== "undefined" && navigator.canShare?.({ files: [file] }));

  useEffect(() => {
    let active = true;
    const job = prepare ?? makeMyWishPoster({
      memo: wish.memo,
      dawn,
      keyword: dawn ? keywordFor(wish.id).word : undefined,
      host: new URL(shareUrl()).host,
    });
    job.then(next => {
      if (!active) return;
      setFile(next);
      url.current = URL.createObjectURL(next);
      setPreview(url.current);
      setWaiting(false);
    }).catch(() => { if (active) setWaiting(false); });
    return () => {
      active = false;
      if (url.current) URL.revokeObjectURL(url.current);
      url.current = "";
    };
  }, [dawn, prepare, wish.id, wish.memo]);

  async function shareFile() {
    if (!file) return;
    try {
      await navigator.share({ files: [file], text });
    } catch (error) {
      if (!aborted(error)) await save(file);
    }
  }

  return (
    <Sheet title="내 별이 떴어요" close={close} onBack={onBack}
      footer={
        <div className="sheet-actions">
          <Button variant="primary" onClick={() => window.open(threadsUrl(text, shareUrl()), "_blank", "noopener,noreferrer")}>Threads에 올리기</Button>
          <div className={canShareFile ? "pair" : "pair solo"}>
            <Button variant="ghost" disabled={!file} onClick={() => { if (file) void save(file); }}>이미지 저장</Button>
            {canShareFile && <Button variant="ghost" onClick={() => { void shareFile(); }}>이미지 공유하기</Button>}
          </div>
        </div>
      }>
      <p className="success-note">이 이미지에는 내 소원만 들어가요</p>
      {preview
        // 공유 미리보기 원본이라 next/image로 바꾸지 않습니다.
        // eslint-disable-next-line @next/next/no-img-element
        ? <img className="wish-poster" src={preview} alt="내 소원이 담긴 이미지" />
        : waiting ? <div className="wish-poster wait" role="status">이미지를 만들고 있어요</div> : null}
      <ShareChoices templates={templates} selected={selected} choose={setSelected} />
      <p className="success-note">이미지는 따로 저장해서 글에 첨부해 주세요</p>
    </Sheet>
  );
}
