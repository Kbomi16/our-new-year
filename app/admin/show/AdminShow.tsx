"use client";

import { useLayoutEffect } from "react";
import Sky from "../../Sky";
import { previewHref, previewScenes, previewSeen, previewSeenKey, type PreviewMode } from "../../../lib/admin-preview";

export default function AdminShow({ configured, mode }: { configured: boolean; mode: PreviewMode }) {
  useLayoutEffect(() => {
    if (previewSeen(mode)) localStorage.setItem(previewSeenKey, "1");
    else localStorage.removeItem(previewSeenKey);
  }, [mode]);

  return (
    <>
      <Sky key={mode} allowTest allowFake={false} configured={configured} scenes={false} />
      <nav className="admin-preview" aria-label="연출 다시 보기">
        {previewScenes.map(scene => (
          <a key={scene.mode} className={`scene-${scene.mode}`} href={previewHref(scene.mode)} aria-current={scene.mode === mode ? "page" : undefined}>
            {scene.label}
          </a>
        ))}
        <a className="scene-back" href="/admin">관리자로</a>
      </nav>
    </>
  );
}
