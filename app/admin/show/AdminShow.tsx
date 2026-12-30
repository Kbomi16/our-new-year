"use client";

import { useLayoutEffect } from "react";
import Sky from "../../Sky";
import { previewHref, previewSeenKey, type PreviewMode } from "../../../lib/admin-preview";

const labels: Record<PreviewMode, string> = {
  full: "마지막 10초부터",
  short: "짧은 연출",
  after: "해돋이 이후",
};

export default function AdminShow({ configured, mode }: { configured: boolean; mode: PreviewMode }) {
  useLayoutEffect(() => {
    if (mode === "after") localStorage.setItem(previewSeenKey, "1");
    else localStorage.removeItem(previewSeenKey);
  }, [mode]);

  return (
    <>
      <Sky key={mode} allowTest allowFake={false} configured={configured} />
      <nav className="admin-preview" aria-label="연출 다시 보기">
        {(Object.keys(labels) as PreviewMode[]).map(item => (
          <a key={item} href={previewHref(item)} aria-current={item === mode ? "page" : undefined}>{labels[item]}</a>
        ))}
        <a href="/admin">관리자로</a>
      </nav>
    </>
  );
}
