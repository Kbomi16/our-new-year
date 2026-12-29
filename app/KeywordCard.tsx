"use client";

import { useEffect, useRef, useState } from "react";
import { keywordFor } from "../lib/keywords";
import { makeKeywordPoster } from "../lib/poster";
import { shareUrl } from "../lib/share";

function aborted(error: unknown) {
  return error instanceof DOMException && error.name === "AbortError";
}

export default function KeywordCard({ wishId, save, title = "2027년 이 별의 키워드" }: {
  wishId: number; save: (file?: File) => Promise<void>; title?: string;
}) {
  const keyword = keywordFor(wishId);
  const [file, setFile] = useState<File>();
  const preview = useRef("");

  useEffect(() => {
    let active = true;
    makeKeywordPoster(keyword.word, keyword.line, new URL(shareUrl()).host).then(next => {
      if (!active) return;
      setFile(next);
      preview.current = URL.createObjectURL(next);
    }).catch(() => {});
    return () => {
      active = false;
      if (preview.current) URL.revokeObjectURL(preview.current);
      preview.current = "";
    };
  }, [keyword.line, keyword.word]);

  async function share() {
    const made = file ?? await makeKeywordPoster(keyword.word, keyword.line, new URL(shareUrl()).host);
    try {
      if (navigator.canShare?.({ files: [made] })) {
        await navigator.share({ files: [made], title: document.title, text: `2027년 이 별의 키워드는 ${keyword.word}` });
        return;
      }
    } catch (error) {
      if (aborted(error)) return;
    }
    await save(made);
  }

  return (
    <div className="keyword">
      <p>{title}</p>
      <strong>{keyword.word}</strong>
      <span>{keyword.line}</span>
      <div className="pair">
        <button className="secondary" type="button" onClick={() => { void save(file); }}>이미지 저장</button>
        <button className="secondary" type="button" onClick={() => { void share(); }}>공유하기</button>
      </div>
    </div>
  );
}
