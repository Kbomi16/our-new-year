"use client";

import { useEffect, useState } from "react";
import { keywordFor } from "../lib/keywords";
import { makeKeywordPoster } from "../lib/poster";
import { shareUrl } from "../lib/share";

function aborted(error: unknown) {
  return error instanceof DOMException && error.name === "AbortError";
}

export function useKeywordPoster(wishId: number | null) {
  const keyword = keywordFor(wishId ?? 0);
  const [file, setFile] = useState<File>();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (wishId === null) return;
    let active = true;
    makeKeywordPoster(keyword.word, keyword.line, new URL(shareUrl()).host).then(next => {
      if (!active) return;
      setFile(next);
      setReady(true);
    }).catch(() => { if (active) setReady(false); });
    return () => { active = false; };
  }, [wishId, keyword.line, keyword.word]);

  async function fileFor() {
    if (wishId === null) throw new Error("keyword");
    return file ?? await makeKeywordPoster(keyword.word, keyword.line, new URL(shareUrl()).host);
  }

  async function share() {
    const made = await fileFor();
    try {
      if (navigator.canShare?.({ files: [made] })) {
        await navigator.share({ files: [made], title: document.title, text: `2027년 이 별의 키워드는 ${keyword.word}` });
        return made;
      }
    } catch (error) {
      if (aborted(error)) return made;
    }
    return made;
  }

  return { keyword, file, ready, share, fileFor };
}

export default function KeywordCard({ wishId, title = "2027년 이 별의 키워드" }: {
  wishId: number; title?: string;
}) {
  const keyword = keywordFor(wishId);
  return (
    <div className="keyword">
      <p>{title}</p>
      <strong>{keyword.word}</strong>
      <span>{keyword.line}</span>
    </div>
  );
}
