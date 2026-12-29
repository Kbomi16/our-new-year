"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Copy, Download, ImageUp, Share2 } from "lucide-react";
import { keywordFor } from "../lib/keywords";
import { makeKeywordPoster, makeMyWishPoster } from "../lib/poster";
import { defaultShareText, shareImageHint, shareImageKind, shareTemplates, shareUrl, threadsUrl, type ShareInput } from "../lib/share";
import Button from "./Button";
import ShareChoices from "./ShareChoices";
import Sheet from "./Sheet";

function aborted(error: unknown) {
  return error instanceof DOMException && error.name === "AbortError";
}

export default function ShareSheet({ share, close, onBack, notify, poster, save }: {
  share: ShareInput; close: () => void; onBack?: () => void; notify: (message: string) => void;
  poster: () => Promise<File>; save: (file?: File) => Promise<void>;
}) {
  const templates = useMemo(() => shareTemplates(share), [share]);
  const [selected, setSelected] = useState(() => {
    const text = defaultShareText(share);
    return templates.find(item => item.text === text)?.id ?? templates[0]?.id ?? "invite";
  });
  const text = templates.find(item => item.id === selected)?.text ?? templates[0]?.text ?? "";
  const kind = shareImageKind(selected, share.dawn, Boolean(share.editable));
  const [made, setMade] = useState<{ kind: typeof kind; file: File }>();
  const [link, setLink] = useState("");
  const generation = useRef(0);
  const file = made?.kind === kind ? made.file : undefined;
  const making = !file;

  useEffect(() => {
    const ticket = ++generation.current;
    const job = kind === "wish" && share.memo
      ? makeMyWishPoster({
        memo: share.memo, dawn: true,
        keyword: share.wishId === undefined ? undefined : keywordFor(share.wishId).word,
        host: new URL(shareUrl()).host,
      })
      : kind === "keyword" && share.wishId !== undefined
        ? makeKeywordPoster(keywordFor(share.wishId).word, keywordFor(share.wishId).line, new URL(shareUrl()).host)
        : poster();
    job.then(next => {
      if (generation.current !== ticket) return;
      setMade({ kind, file: next });
    }).catch(() => {});
  }, [kind, poster, share.dawn, share.memo, share.wishId]);

  const canShare = typeof navigator.share === "function";
  const canShareFile = Boolean(!making && file && navigator.canShare?.({ files: [file] }));
  const items = [
    { key: "copy", label: "링크 복사", icon: <Copy />, run: copy },
    ...(canShare ? [{ key: "apps", label: "다른 앱", icon: <Share2 />, run: () => native({ title: document.title, text, url: shareUrl() }) }] : []),
    { key: "save", label: "이미지 저장", icon: <Download />, run: () => { if (!making && file) void save(file); }, disabled: making || !file },
    ...(canShareFile ? [{ key: "image", label: "이미지 공유", icon: <ImageUp />, run: () => native({ files: [file!], title: document.title, text }) }] : []),
  ];

  async function copy() {
    const url = shareUrl();
    try {
      await navigator.clipboard.writeText(url);
      notify("링크를 복사했어요.");
      close();
    } catch {
      setLink(url);
    }
  }
  async function native(data: ShareData) {
    try {
      await navigator.share(data);
    } catch (error) {
      if (!aborted(error)) notify("공유하지 못했어요. 링크 복사를 이용해 주세요.");
    }
  }

  return (
    <Sheet title={share.dawn ? "새해 하늘 공유하기" : "하늘 공유하기"} close={close} onBack={onBack}
      footer={
        <div className="sheet-actions">
          <Button variant="primary" onClick={() => window.open(threadsUrl(text, shareUrl()), "_blank", "noopener,noreferrer")}>Threads에 공유하기</Button>
        </div>
      }>
      <ShareChoices templates={templates} selected={selected} choose={setSelected} />
      {share.dawn && <p className="image-hint">{shareImageHint(kind)}</p>}
      <div className="share-grid" style={{ gridTemplateColumns: `repeat(${Math.min(4, items.length)}, minmax(0, 1fr))` }}>
        {items.map(item =>
          <button key={item.key} type="button" disabled={item.disabled} onClick={() => { void item.run(); }}>
            <span>{item.icon}</span>
            {item.label}
          </button>)}
      </div>
      {link && <label className="share-link">아래 주소를 길게 눌러 복사해 주세요
        <input readOnly value={link} onFocus={event => event.target.select()} /></label>}
    </Sheet>
  );
}
