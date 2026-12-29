"use client";

import { useEffect, useRef, type FormEvent } from "react";
import { clipChars, countChars, limits, parseDraft, type Draft } from "../lib/wishes";

type Field = "nickname" | "memo";

export default function WriteForm({ draft, editing, saving, error, change, submit }: {
  draft: Draft; editing: boolean; saving: boolean; error: string;
  change: (draft: Draft) => void; submit: (draft: Draft) => void;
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

  function field(name: Field, label: string, placeholder: string) {
    const count = countChars(draft[name]);
    const shared = {
      id: name,
      value: draft[name],
      disabled: saving,
      placeholder,
      "aria-label": label,
      onCompositionEnd: (event: { currentTarget: { value: string } }) => type(name, event.currentTarget.value, false),
    };
    return (
      <label className="field" htmlFor={name}>
        <span>{label}</span>
        <span className="input">
          {name === "nickname"
            ? <input {...shared} autoComplete="off" enterKeyHint="next"
              onChange={event => type(name, event.target.value, (event.nativeEvent as InputEvent).isComposing)} />
            : <textarea {...shared} rows={3}
              onChange={event => type(name, event.target.value, (event.nativeEvent as InputEvent).isComposing)} />}
          <small className={count > limits[name] ? "over" : undefined}>{count}/{limits[name]}</small>
        </span>
      </label>
    );
  }

  return (
    <form ref={root} className="write" onSubmit={(event: FormEvent) => {
      event.preventDefault();
      if (valid && !saving) submit(valid);
    }}>
      <h1>{editing ? "소원을 고쳐볼까요?" : "소원을 남겨볼까요?"}</h1>
      <p className="write-guide">{editing ? "고친 소원은 같은 별에 그대로 남아요" : "남긴 소원은 밤하늘에 별로 떠요"}</p>
      {field("nickname", "닉네임", "닉네임을 적어 주세요")}
      {field("memo", "소원", "새해에는 어떤 일이 있으면 좋을까요?")}
      <p className="write-note">다른 사람이 내 별을 누르면 닉네임과 소원이 보여요</p>
      {error && <p className="error" role="alert">{error}</p>}
      <button className={`primary${saving ? " pending" : ""}`} disabled={!valid || saving}>
        {saving && <i className="spinner" aria-hidden="true" />}
        {saving ? (editing ? "수정 중..." : "남기는 중...") : editing ? "수정하기" : "남기기"}
      </button>
    </form>
  );
}
