"use client";

import { useEffect, type FormEvent } from "react";
import { profiles } from "../lib/profiles";
import { clipChars, countChars, limits, parseDraft, type Draft } from "../lib/wishes";
import Avatar from "./Avatar";

type Field = "nickname" | "memo";

export default function WriteForm({ draft, editing, saving, error, change, submit }: {
  draft: Draft; editing: boolean; saving: boolean; error: string;
  change: (draft: Draft) => void; submit: (draft: Draft) => void;
}) {
  const valid = parseDraft(draft);

  useEffect(() => {
    function focusIn(event: FocusEvent) {
      const target = event.target;
      if (target instanceof HTMLElement && target.matches("input, textarea")) {
        target.scrollIntoView({ block: "nearest" });
      }
    }
    document.addEventListener("focusin", focusIn);
    return () => document.removeEventListener("focusin", focusIn);
  }, []);

  function type(field: Field, value: string, composing: boolean) {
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
            : <textarea {...shared} rows={4}
              onChange={event => type(name, event.target.value, (event.nativeEvent as InputEvent).isComposing)} />}
          <small className={count > limits[name] ? "over" : undefined}>{count}/{limits[name]}</small>
        </span>
      </label>
    );
  }

  return (
    <form id="write-form" className="write" onSubmit={(event: FormEvent) => {
      event.preventDefault();
      if (valid && !saving) submit(valid);
    }}>
      <p className="write-guide">{editing ? "고친 소원은 같은 별에 그대로 남아요" : "남긴 소원은 밤하늘에 별로 떠요"}</p>
      <fieldset className="profiles" disabled={saving}>
        <legend>프로필</legend>
        <div className="profile-picks" role="radiogroup" aria-label="프로필">
          {profiles.map(item => (
            <button key={item.id} type="button" role="radio" aria-checked={draft.profile === item.id}
              aria-label={item.label} className={draft.profile === item.id ? "on" : undefined}
              onClick={() => change({ ...draft, profile: item.id })}>
              <Avatar profile={item.id} />
            </button>
          ))}
        </div>
      </fieldset>
      {field("nickname", "닉네임", "닉네임을 적어 주세요")}
      {field("memo", "소원", "새해에는 어떤 일이 있으면 좋을까요?")}
      <p className="write-note">다른 사람이 내 별을 누르면 닉네임과 소원이 보여요</p>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="sr-only" type="submit" disabled={!valid || saving}>
        {editing ? "수정하기" : "남기기"}
      </button>
    </form>
  );
}
