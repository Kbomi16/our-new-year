import { formatDay } from "../lib/format";
import type { Wish } from "../lib/wishes";
import Sheet from "./Sheet";

export default function WishSheet({ item, action, close }: {
  item: Wish; action: { label: string; run: () => void }; close: () => void;
}) {
  return (
    <Sheet label={`${item.nickname} 님의 소원`} back close={close}>
      <div className="wish-head">
        <span className="avatar" aria-hidden="true">{[...item.nickname][0]}</span>
        <p><strong>{item.nickname} 님</strong><time dateTime={new Date(item.createdAt).toISOString()}>{formatDay(item.createdAt)}</time></p>
      </div>
      <p className="wish-memo">{item.memo}</p>
      <button className={action.label === "닫기" ? "secondary wide" : "primary"} type="button" onClick={action.run}>{action.label}</button>
    </Sheet>
  );
}
