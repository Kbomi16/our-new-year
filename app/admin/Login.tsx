"use client";

import { useState, type FormEvent } from "react";

export default function Login() {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/admin/login", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }),
      });
      if (response.ok) return location.reload();
      const payload = await response.json().catch(() => null) as { error?: string } | null;
      setError(payload?.error ?? "들어가지 못했어요.");
    } catch {
      setError("연결을 확인해 주세요.");
    }
    setBusy(false);
  }

  return (
    <main className="admin">
      <form onSubmit={submit}>
        <h1>관리자 확인</h1>
        <label htmlFor="password">비밀번호</label>
        <input id="password" type="password" value={password} autoComplete="current-password"
          onChange={event => setPassword(event.target.value)} />
        {error && <p className="admin-error" role="alert">{error}</p>}
        <button className="primary" disabled={!password || busy}>{busy ? "확인하고 있어요…" : "들어가기"}</button>
      </form>
    </main>
  );
}
