"use client";

import { useState } from "react";
import type { AdminLantern } from "../../lib/admin-list";
import { formatDate } from "../../lib/format";
import { colors } from "../../lib/lanterns";

export default function Lanterns({ initial, pageSize }: { initial: AdminLantern[]; pageSize: number }) {
  const [rows, setRows] = useState(initial);
  const [more, setMore] = useState(initial.length === pageSize);
  const [busy, setBusy] = useState<number | "more" | null>(null);
  const [error, setError] = useState("");

  async function call<T>(key: number | "more", path: string, init?: RequestInit) {
    setBusy(key);
    setError("");
    try {
      const response = await fetch(path, init);
      const payload = await response.json() as T & { error?: string };
      if (response.ok) return payload;
      setError(payload.error ?? "요청을 처리하지 못했어요.");
    } catch {
      setError("연결을 확인해 주세요.");
    } finally {
      setBusy(null);
    }
    return null;
  }

  async function change(row: AdminLantern) {
    const action = row.deleted_at ? "restore" : "delete";
    if (action === "delete" && !confirm(`${row.nickname}님의 풍등을 숨길까요?`)) return;
    const result = await call<{ deletedAt: string | null }>(row.id, "/api/admin/lanterns", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: row.id, action }),
    });
    if (result) setRows(prev => prev.map(item => item.id === row.id ? { ...item, deleted_at: result.deletedAt } : item));
  }

  async function loadMore() {
    const result = await call<{ rows: AdminLantern[] }>("more", `/api/admin/lanterns?before=${rows[rows.length - 1].id}`);
    if (!result) return;
    setRows(prev => [...prev, ...result.rows]);
    setMore(result.rows.length === pageSize);
  }

  return (
    <>
      {error && <p className="admin-error" role="alert">{error}</p>}
      {!rows.length && <p>아직 띄운 풍등이 없어요.</p>}
      <ol className="admin-list">
        {rows.map(row => (
          <li key={row.id} className={row.deleted_at ? "deleted" : undefined}>
            <div>
              <strong>{row.nickname}</strong> <small>{colors[row.color].name}</small>
              <p>{row.memo}</p>
              <small>{formatDate(Date.parse(row.created_at))}{row.deleted_at && ` · 숨김 ${formatDate(Date.parse(row.deleted_at))}`}</small>
            </div>
            <button className="secondary" disabled={busy !== null} onClick={() => change(row)}>{row.deleted_at ? "복구" : "숨기기"}</button>
          </li>
        ))}
      </ol>
      {more && <button className="secondary" disabled={busy !== null} onClick={loadMore}>더 보기</button>}
    </>
  );
}
