import { formatDay } from "../lib/format";
import type { Wish } from "../lib/wishes";
import KeywordCard from "./KeywordCard";
import Sheet from "./Sheet";
import SparkleButton from "./SparkleButton";

export default function WishSheet({ item, action, close, mine, dawn, sparkle, onCount, notify, save }: {
  item: Wish; action: { label: string; run: () => void }; close: () => void;
  mine: boolean; dawn: boolean; sparkle: boolean;
  onCount: (count: number) => void; notify: (message: string) => void; save: (file?: File) => Promise<void>;
}) {
  return (
    <Sheet label={`${item.nickname} 님의 소원`} back close={close}>
      <div className="wish-head">
        <span className="avatar" aria-hidden="true">{[...item.nickname][0]}</span>
        <p><strong>{item.nickname} 님</strong><time dateTime={new Date(item.createdAt).toISOString()}>{formatDay(item.createdAt)}</time></p>
      </div>
      <p className="wish-memo">{item.memo}</p>
      <SparkleButton wishId={item.id} count={item.sparkleCount} mine={mine} enabled={sparkle} onCount={onCount} notify={notify} />
      {dawn && <KeywordCard wishId={item.id} save={save} />}
      <button className={action.label === "닫기" ? "secondary wide" : "primary"} type="button" onClick={action.run}>{action.label}</button>
    </Sheet>
  );
}
