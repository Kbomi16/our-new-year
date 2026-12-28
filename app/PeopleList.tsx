"use client";

import { useState } from "react";
import { formatDay } from "../lib/format";
import type { Wish } from "../lib/wishes";

const step = 20;

export default function PeopleList({ items, mine, open }: { items: Wish[]; mine?: number; open: (id: number) => void }) {
  const [limit, setLimit] = useState(step);
  if (!items.length) return <p className="empty">아직 남긴 소원이 없어요. 첫 번째 별을 띄워 보세요.</p>;
  return (
    <>
      <ol className="people">
        {items.slice(0, limit).map(item => (
          <li key={item.id}>
            <button type="button" onClick={() => open(item.id)}>
              <span className="avatar" aria-hidden="true">{[...item.nickname][0]}</span>
              <span>
                <strong>{item.nickname} 님{item.id === mine && <em>내 별</em>}</strong>
                <span className="people-memo">{item.memo}</span>
                <time dateTime={new Date(item.createdAt).toISOString()}>{formatDay(item.createdAt)}</time>
              </span>
            </button>
          </li>
        ))}
      </ol>
      {items.length > limit &&
        <button className="secondary wide" type="button" onClick={() => setLimit(limit + step)}>더 보기</button>}
    </>
  );
}
