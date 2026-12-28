import { colors, type Lantern } from "../lib/lanterns";
import { formatDate } from "../lib/format";
import LanternIcon from "./LanternIcon";
import Sheet from "./Sheet";

export default function WishSheet({ item, action, close }: {
  item: Lantern; action: { label: string; run: () => void }; close: () => void;
}) {
  return (
    <Sheet label={`${item.nickname}님의 소원`} close={close}>
      <div className="wish-head">
        <span className="wish-icon"><LanternIcon color={item.color} /></span>
        <div>
          <p>{colors[item.color].name} 풍등을 띄운 사람</p>
          <h2>{item.nickname}</h2>
        </div>
      </div>
      <p className="wish-memo">{item.memo}</p>
      <time dateTime={new Date(item.createdAt).toISOString()}>{formatDate(item.createdAt)}</time>
      <button className="primary" type="button" onClick={action.run}>{action.label}</button>
    </Sheet>
  );
}
