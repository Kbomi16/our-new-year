"use client";

import { useEffect, useRef, type FormEvent } from "react";
import { Check, ChevronLeft } from "lucide-react";
import { clipChars, colors, countChars, limits, parseDraft, type Color, type Draft } from "../lib/lanterns";
import LanternIcon from "./LanternIcon";

type Field = "nickname" | "memo";

export default function WriteForm({ draft, editing, saving, error, change, back, submit }: {
  draft: Draft; editing: boolean; saving: boolean; error: string;
  change: (draft: Draft) => void; back: () => void; submit: (draft: Draft) => void;
}) {
  const root = useRef<HTMLFormElement>(null);

  // iOS는 키보드가 올라와도 dvh가 줄지 않아서 실제로 보이는 영역에 맞춥니다.
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    function fit() {
      const element = root.current;
      if (!element || !viewport || viewport.scale > 1.01) return;
      element.style.setProperty("--visible", `${viewport.height}px`);
      element.style.setProperty("--shift", `${viewport.offsetTop}px`);
      const active = document.activeElement;
      if (active instanceof HTMLElement && element.contains(active) && active.matches("input, textarea")) {
        active.scrollIntoView({ block: "center" });
      }
    }
    fit();
    viewport.addEventListener("resize", fit);
    viewport.addEventListener("scroll", fit);
    return () => {
      viewport.removeEventListener("resize", fit);
      viewport.removeEventListener("scroll", fit);
    };
  }, []);

  const valid = parseDraft(draft);

  function type(field: Field, value: string, composing: boolean) {
    // 한글을 조합하는 중에 자르면 글자가 깨지므로 조합이 끝난 뒤에만 자릅니다.
    change({ ...draft, [field]: composing ? value : clipChars(value, limits[field]) });
  }

  function props(field: Field) {
    return {
      id: field,
      value: draft[field],
      disabled: saving,
      "aria-describedby": `${field}-count`,
      onCompositionEnd: (event: { currentTarget: { value: string } }) => type(field, event.currentTarget.value, false),
    };
  }

  function counter(field: Field) {
    const count = countChars(draft[field]);
    return (
      <span id={`${field}-count`} className={count > limits[field] ? "over" : undefined}>{count}/{limits[field]}</span>
    );
  }

  return (
    <form ref={root} className="write" onSubmit={(event: FormEvent) => {
      event.preventDefault();
      if (valid && !saving) submit(valid);
    }}>
      <header className="write-head">
        <button className="round" type="button" aria-label="뒤로 가기" disabled={saving} onClick={back}><ChevronLeft /></button>
        <h1>{editing ? "내 풍등 수정" : "풍등 날리기"}</h1>
      </header>
      <div className="write-scroll">
        <p className="write-guide">풍등 색을 고르고 소원을 적어 주세요</p>
        <div className="write-preview"><LanternIcon color={draft.color} /></div>
        <div className="glass write-card">
          <fieldset disabled={saving}>
            <legend>풍등 색</legend>
            <div className="swatches">
              {(Object.keys(colors) as Color[]).map(key => (
                <label key={key}>
                  <input type="radio" name="color" value={key} checked={draft.color === key}
                    onChange={() => change({ ...draft, color: key })} />
                  <i style={{ background: `linear-gradient(${colors[key].light}, ${colors[key].hex})` }}>
                    {draft.color === key && <Check />}
                  </i>
                  {colors[key].name}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="field" htmlFor="nickname">닉네임 {counter("nickname")}</label>
          <input {...props("nickname")} placeholder="닉네임을 적어 주세요" autoComplete="off" enterKeyHint="next"
            onChange={event => type("nickname", event.target.value, (event.nativeEvent as InputEvent).isComposing)} />
          <label className="field" htmlFor="memo">소원이나 덕담 {counter("memo")}</label>
          <textarea {...props("memo")} rows={3} placeholder="2027년에 이루고 싶은 소원을 적어 주세요"
            onChange={event => type("memo", event.target.value, (event.nativeEvent as InputEvent).isComposing)} />
          <p className="write-note">닉네임과 소원은 다른 사람이 풍등을 누르면 보여요</p>
        </div>
      </div>
      <footer className="write-foot">
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary" disabled={!valid || saving}>
          {saving ? (editing ? "고치고 있어요…" : "띄우고 있어요…") : editing ? "수정 저장" : "하늘에 띄우기"}
        </button>
      </footer>
    </form>
  );
}
