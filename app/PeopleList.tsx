"use client";

import { useEffect, useState } from "react";
import { formatDay } from "../lib/format";
import type { Wish } from "../lib/wishes";
import Avatar from "./Avatar";
import Button from "./Button";

const step = 20;

export default function PeopleList({ items, mine, open, scroll }: {
  items: Wish[]; mine?: number; open: (id: number) => void; scroll?: number;
}) {
  const [limit, setLimit] = useState(step);
  useEffect(() => {
    if (!scroll) return;
    const body = document.querySelector(".sheet.list .sheet-body");
    if (body instanceof HTMLElement) body.scrollTop = scroll;
  }, [scroll]);
  if (!items.length) return <p className="empty">아직 남긴 소원이 없어요. 첫 번째 별을 띄워 보세요.</p>;
  return (
    <>
      <ol className="people">
        {items.slice(0, limit).map(item => (
          <li key={item.id}>
            <button type="button" onClick={() => open(item.id)}>
              <Avatar profile={item.profile} nickname={item.nickname} />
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
        <Button variant="ghost" className="more" onClick={() => setLimit(limit + step)}>더 보기</Button>}
    </>
  );
}
