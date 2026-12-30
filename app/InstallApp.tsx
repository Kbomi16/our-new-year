"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { installKind, isAppleMobile } from "../lib/install";
import Sheet from "./Sheet";
import Button from "./Button";

type PromptEvent = Event & { prompt: () => Promise<void> };

function subscribe() {
  return () => {};
}
function standaloneNow() {
  return window.matchMedia("(display-mode: standalone)").matches
    || ("standalone" in navigator && Boolean((navigator as Navigator & { standalone?: boolean }).standalone));
}
function appleNow() {
  return isAppleMobile(navigator.userAgent, navigator.maxTouchPoints);
}

export default function InstallApp() {
  const [promptEvent, setPromptEvent] = useState<PromptEvent | null>(null);
  const [guide, setGuide] = useState(false);
  const [installed, setInstalled] = useState(false);
  const standalone = useSyncExternalStore(subscribe, standaloneNow, () => false) || installed;
  const apple = useSyncExternalStore(subscribe, appleNow, () => false);

  useEffect(() => {
    if ("serviceWorker" in navigator) void navigator.serviceWorker.register("/sw.js");
    function ready(event: Event) {
      event.preventDefault();
      setPromptEvent(event as PromptEvent);
    }
    function done() {
      setPromptEvent(null);
      setInstalled(true);
    }
    window.addEventListener("beforeinstallprompt", ready);
    window.addEventListener("appinstalled", done);
    return () => {
      window.removeEventListener("beforeinstallprompt", ready);
      window.removeEventListener("appinstalled", done);
    };
  }, []);

  const kind = installKind({ standalone, apple, prompt: Boolean(promptEvent) });
  if (kind === "hidden") return null;

  async function install() {
    if (kind === "prompt" && promptEvent) {
      await promptEvent.prompt();
      setPromptEvent(null);
      return;
    }
    setGuide(true);
  }

  return (
    <>
      <button className="install-btn" type="button" onClick={() => { void install(); }}>홈 화면에 추가</button>
      {guide &&
        <Sheet title="홈 화면에 추가하기" close={() => setGuide(false)}
          footer={<Button variant="primary" onClick={() => setGuide(false)}>알겠어요</Button>}>
          {apple
            ? <ol className="install-steps">
              <li>1. 사파리 공유 버튼을 눌러 주세요.</li>
              <li>2. 홈 화면에 추가를 눌러 주세요.</li>
              <li>3. 추가를 누르면 아이콘이 생겨요.</li>
            </ol>
            : <ol className="install-steps">
              <li>1. 브라우저 메뉴를 열어 주세요.</li>
              <li>2. 앱 설치 또는 홈 화면에 추가를 눌러 주세요.</li>
            </ol>}
        </Sheet>}
    </>
  );
}
