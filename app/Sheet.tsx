"use client";

import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { ChevronLeft, X } from "lucide-react";
import Button from "./Button";

export default function Sheet({
  title, header, footer, close, onBack, list, preview, tall, children,
}: {
  title: ReactNode;
  header?: ReactNode;
  footer?: ReactNode;
  close: () => void;
  onBack?: () => void;
  list?: boolean;
  preview?: boolean;
  tall?: boolean;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const grab = useRef<number | null>(null);
  const outside = useRef(false);
  const opener = useRef<HTMLElement | null>(null);
  const scrollTimer = useRef(0);
  const [more, setMore] = useState(false);
  const label = typeof title === "string" ? title : "시트";
  const long = typeof title === "string" && [...title].length > 16;

  useEffect(() => {
    const element = dialog.current!;
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    element.showModal();
    heading.current?.focus();
    const root = document.documentElement;
    const page = document.body;
    const previous = { root: root.style.overflow, page: page.style.overflow };
    root.style.overflow = "hidden";
    page.style.overflow = "hidden";
    return () => {
      element.close();
      root.style.overflow = previous.root;
      page.style.overflow = previous.page;
      window.clearTimeout(scrollTimer.current);
      if (opener.current?.isConnected) opener.current.focus();
    };
  }, []);

  useEffect(() => {
    const viewport = window.visualViewport;
    const element = dialog.current;
    if (!viewport || !element) return;
    function fit() {
      if (!viewport || !element || viewport.scale > 1.01) return;
      element.style.setProperty("--visible", `${viewport.height}px`);
    }
    fit();
    viewport.addEventListener("resize", fit);
    viewport.addEventListener("scroll", fit);
    return () => {
      viewport.removeEventListener("resize", fit);
      viewport.removeEventListener("scroll", fit);
    };
  }, []);

  useEffect(() => {
    const element = body.current;
    if (!element) return;
    const update = () => {
      setMore(element.scrollHeight - element.scrollTop - element.clientHeight > 2);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, [children, footer]);

  function drag(event: PointerEvent<HTMLDivElement>) {
    if (grab.current === null) return;
    const moved = Math.max(0, event.clientY - grab.current);
    dialog.current!.style.translate = `0 ${moved}px`;
    if (event.type === "pointermove") return;
    grab.current = null;
    dialog.current!.style.translate = "";
    if (event.type === "pointerup" && moved > 70) close();
  }

  function scrolled() {
    const element = body.current;
    if (!element) return;
    element.classList.add("is-scrolling");
    window.clearTimeout(scrollTimer.current);
    scrollTimer.current = window.setTimeout(() => element.classList.remove("is-scrolling"), 800);
    setMore(element.scrollHeight - element.scrollTop - element.clientHeight > 2);
  }

  return (
    <dialog ref={dialog} className={`sheet${list || tall ? " list" : ""}${preview ? " preview" : ""}`} aria-label={label}
      onCancel={event => { event.preventDefault(); if (onBack) onBack(); else close(); }}
      onPointerDown={event => { outside.current = event.target === dialog.current; }}
      onClick={event => { if (outside.current && event.target === dialog.current) close(); }}>
      <div className="grab" aria-hidden="true"
        onPointerDown={event => { grab.current = event.clientY; event.currentTarget.setPointerCapture(event.pointerId); }}
        onPointerMove={drag} onPointerUp={drag} onPointerCancel={drag}><i /></div>
      <header className="sheet-head">
        {onBack &&
          <Button variant="icon" aria-label="뒤로 가기" onClick={onBack}><ChevronLeft /></Button>}
        <div className="sheet-heading">
          <h2 ref={heading} tabIndex={-1} className={`sheet-title${long ? " compact" : ""}`}>{title}</h2>
          {header}
        </div>
        <Button variant="icon" aria-label="닫기" onClick={close}><X /></Button>
      </header>
      <div ref={body} className="sheet-body" tabIndex={-1} onScroll={scrolled}>
        {children}
        {more && <div className="sheet-fade" aria-hidden="true" />}
      </div>
      {footer ? <div className="sheet-foot">{footer}</div> : <div className="sheet-pad" />}
    </dialog>
  );
}
