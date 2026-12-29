"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

function subscribe() { return () => {}; }
function popoverSupported() { return "showPopover" in HTMLElement.prototype; }

function openDialog() {
  return document.querySelector("dialog[open]");
}

export default function Toast({ message, raise }: { message: string; raise: number }) {
  const node = useRef<HTMLDivElement>(null);
  const supported = useSyncExternalStore(subscribe, popoverSupported, () => false);
  const host = !supported && typeof document !== "undefined" ? openDialog() ?? document.body : null;

  useEffect(() => {
    const element = node.current;
    if (!element || !supported) return;
    if (!message) {
      element.classList.add("out");
      const timer = window.setTimeout(() => {
        if (element.matches(":popover-open")) element.hidePopover();
      }, 120);
      return () => window.clearTimeout(timer);
    }
    element.classList.remove("out");
    element.classList.add("in");
    try {
      if (element.matches(":popover-open")) element.hidePopover();
      element.showPopover();
    } catch {
      // 시트가 바뀌는 동안에는 다음 표시에서 다시 올립니다.
    }
  }, [message, raise, supported]);

  const toast = (
    <div ref={node} className="toast" popover={supported ? "manual" : undefined}
      role="status" aria-live="polite">
      {message}
    </div>
  );

  if (supported) return toast;
  return host && message ? createPortal(toast, host) : toast;
}
