"use client";

import { useEffect, useRef, type PointerEvent, type ReactNode } from "react";
import { ChevronLeft } from "lucide-react";

export default function Sheet({ label, close, tall, back, children }: {
  label: string; close: () => void; tall?: boolean; back?: boolean; children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const grab = useRef<number | null>(null);
  // 시트 안에서 글자를 끌어 선택하다 바깥에서 손을 떼도 닫히지 않게 누르기 시작한 곳을 봅니다.
  const outside = useRef(false);

  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  function drag(event: PointerEvent<HTMLDivElement>) {
    if (grab.current === null) return;
    const moved = Math.max(0, event.clientY - grab.current);
    dialog.current!.style.translate = `0 ${moved}px`;
    if (event.type === "pointermove") return;
    grab.current = null;
    dialog.current!.style.translate = "";
    if (event.type === "pointerup" && moved > 70) close();
  }

  return (
    <dialog ref={dialog} className={`sheet ${tall ? "tall" : ""}`} aria-label={label}
      onCancel={event => { event.preventDefault(); close(); }}
      onPointerDown={event => { outside.current = event.target === dialog.current; }}
      onClick={event => { if (outside.current && event.target === dialog.current) close(); }}>
      {back && <button className="sheet-back" type="button" aria-label="뒤로 가기" onClick={close}><ChevronLeft /></button>}
      <div className="sheet-body">
        <div className="grab" aria-hidden="true"
          onPointerDown={event => { grab.current = event.clientY; event.currentTarget.setPointerCapture(event.pointerId); }}
          onPointerMove={drag} onPointerUp={drag} onPointerCancel={drag}><i /></div>
        {children}
      </div>
    </dialog>
  );
}
