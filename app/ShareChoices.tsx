"use client";

import type { ShareTemplate } from "../lib/share";

export default function ShareChoices({ templates, selected, choose }: {
  templates: ShareTemplate[]; selected: string; choose: (id: string) => void;
}) {
  const current = templates.find(item => item.id === selected) ?? templates[0];
  return (
    <div className="share-choices">
      <p>공유할 문구</p>
      <div className="chips">
        {templates.map(item =>
          <button key={item.id} type="button" className={item.id === current?.id ? "on" : ""} onClick={() => choose(item.id)}>
            {item.label}
          </button>)}
      </div>
      {current && <p className="share-text">{current.text}</p>}
    </div>
  );
}
