"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Copy, Download, ImageUp, Share2 } from "lucide-react";
import { defaultShareText, shareTemplates, shareUrl, threadsUrl, type ShareInput } from "../lib/share";
import ShareChoices from "./ShareChoices";
import Sheet from "./Sheet";

function aborted(error: unknown) {
  return error instanceof DOMException && error.name === "AbortError";
}

export default function ShareSheet({ share, dawn, close, notify, poster, save }: {
  share: ShareInput; dawn: boolean; close: () => void; notify: (message: string) => void;
  poster: () => Promise<File>; save: (file?: File) => Promise<void>;
}) {
  const templates = useMemo(() => shareTemplates(share), [share]);
  const [selected, setSelected] = useState(() => {
    const text = defaultShareText(share);
    return templates.find(item => item.text === text)?.id ?? templates[0]?.id ?? "invite";
  });
  const text = templates.find(item => item.id === selected)?.text ?? templates[0]?.text ?? "";
  const [file, setFile] = useState<File>();
  const [link, setLink] = useState("");
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    poster().then(setFile).catch(() => {});
  }, [poster]);

  const canShare = typeof navigator.share === "function";
  const canShareFile = Boolean(file && navigator.canShare?.({ files: [file] }));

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
    <Sheet label="공유하기" close={close}>
      <h2 className="sheet-title">{dawn ? "새해 하늘 공유하기" : "하늘 공유하기"}</h2>
      <ShareChoices templates={templates} selected={selected} choose={setSelected} />
      <button className="primary" type="button"
        onClick={() => window.open(threadsUrl(text, shareUrl()), "_blank", "noopener,noreferrer")}>Threads에 공유하기</button>
      <div className="share-grid">
        <button type="button" onClick={copy}><Copy />링크 복사</button>
        {canShare && <button type="button" onClick={() => native({ title: document.title, text, url: shareUrl() })}><Share2 />다른 앱</button>}
        <button type="button" onClick={() => { void save(file); }}><Download />이미지 저장</button>
        {canShareFile && <button type="button" onClick={() => native({ files: [file!], title: document.title, text })}><ImageUp />이미지 공유</button>}
      </div>
      {link && <label className="share-link">아래 주소를 길게 눌러 복사해 주세요
        <input readOnly value={link} onFocus={event => event.target.select()} /></label>}
    </Sheet>
  );
}
