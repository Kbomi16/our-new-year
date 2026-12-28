"use client";

import { useState } from "react";
import { formatDate } from "../lib/format";
import type { Lantern } from "../lib/lanterns";
import LanternIcon from "./LanternIcon";

const step = 20;

export default function PeopleList({ items, mine, open }: { items: Lantern[]; mine?: number; open: (id: number) => void }) {
  const [limit, setLimit] = useState(step);
  if (!items.length) return <p className="empty">아직 띄운 풍등이 없어요. 첫 번째 풍등을 날려 보세요.</p>;
  return (
    <>
      <ol className="people">
        {items.slice(0, limit).map(item => (
          <li key={item.id}>
            <button type="button" onClick={() => open(item.id)}>
              <LanternIcon color={item.color} />
              <span>
                <strong>{item.nickname}{item.id === mine && <em>내 풍등</em>}</strong>
                <span className="people-memo">{item.memo}</span>
                <time dateTime={new Date(item.createdAt).toISOString()}>{formatDate(item.createdAt)}</time>
              </span>
            </button>
          </li>
        ))}
      </ol>
      {items.length > limit &&
        <button className="secondary" type="button" onClick={() => setLimit(limit + step)}>더 보기</button>}
    </>
  );
}
