"use client";

import { useEffect, useRef } from "react";
import { formatDay } from "../lib/format";
import type { Wish } from "../lib/wishes";
import KeywordCard from "./KeywordCard";
import Sheet from "./Sheet";
import SparkleButton from "./SparkleButton";

export default function WishSheet({ item, action, close, mine, dawn, waiting, sparkle, focusKeyword, onCount, onSent, notify, save, shareMine }: {
  item: Wish; action: { label: string; run: () => void }; close: () => void;
  mine: boolean; dawn: boolean; waiting: boolean; sparkle: boolean; focusKeyword: boolean;
  onCount: (count: number) => void; onSent: (id: number) => void; notify: (message: string) => void;
  save: (file?: File) => Promise<void>; shareMine?: () => void;
}) {
  const keyword = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (focusKeyword) keyword.current?.scrollIntoView({ block: "start" });
  }, [focusKeyword]);

  return (
    <Sheet label={`${item.nickname} 님의 소원`} back close={close}>
      <div className="wish-head">
        <span className="avatar" aria-hidden="true">{[...item.nickname][0]}</span>
        <p><strong>{item.nickname} 님</strong><time dateTime={new Date(item.createdAt).toISOString()}>{formatDay(item.createdAt)}</time></p>
      </div>
      <p className="wish-memo">{item.memo}</p>
      <SparkleButton wishId={item.id} count={item.sparkleCount} mine={mine} enabled={sparkle} onCount={onCount} onSent={onSent} notify={notify} />
      {dawn &&
        <div ref={keyword}>
          <KeywordCard wishId={item.id} save={save} title={mine && focusKeyword ? "내 별의 2027년 키워드" : "2027년 이 별의 키워드"} />
        </div>}
      {waiting &&
        <div className="keyword">
          <p>0시가 되면 이 별의 새해 키워드가 열려요</p>
        </div>}
      {shareMine && <button className="secondary wide" type="button" onClick={shareMine}>내 별 공유하기</button>}
      <button className={action.label === "닫기" ? "secondary wide" : "primary"} type="button" onClick={action.run}>{action.label}</button>
    </Sheet>
  );
}
