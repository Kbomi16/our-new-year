"use client";

import { useRef, type KeyboardEvent } from "react";
import type { ShareTemplate } from "../lib/share";

export default function ShareChoices({ templates, selected, choose }: {
  templates: ShareTemplate[]; selected: string; choose: (id: string) => void;
}) {
  const current = templates.find(item => item.id === selected) ?? templates[0];
  const group = useRef<HTMLDivElement>(null);

  function move(event: KeyboardEvent<HTMLDivElement>) {
    const index = Math.max(0, templates.findIndex(item => item.id === current?.id));
    const next = event.key === "ArrowRight" || event.key === "ArrowDown" ? index + 1
      : event.key === "ArrowLeft" || event.key === "ArrowUp" ? index - 1 : null;
    if (next === null || next < 0 || next >= templates.length) return;
    event.preventDefault();
    choose(templates[next].id);
    const button = group.current?.querySelectorAll<HTMLButtonElement>("[role=radio]")[next];
    button?.focus();
  }

  return (
    <div className="share-choices">
      <p id="share-choice-label">공유할 문구</p>
      <div ref={group} className="chips" role="radiogroup" aria-labelledby="share-choice-label" onKeyDown={move}>
        {templates.map(item =>
          <button key={item.id} type="button" role="radio" aria-checked={item.id === current?.id}
            tabIndex={item.id === current?.id ? 0 : -1}
            className={item.id === current?.id ? "on" : ""} onClick={() => choose(item.id)}>
            {item.label}
          </button>)}
      </div>
      {current && <p className="share-text">{current.text}</p>}
    </div>
  );
}
