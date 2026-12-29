import { skyClient } from "./supabase";
import { visitorId } from "./visitor";

/** 같은 하늘을 보는 사람 수를 셉니다. 같은 브라우저의 탭은 한 명입니다. */
export function watchPresence(onCount: (count: number | null) => void) {
  const client = skyClient();
  if (!client) {
    onCount(null);
    return () => {};
  }
  const channel = client.channel("wish-sky:presence", { config: { presence: { key: visitorId() } } });
  const publish = () => onCount(Object.keys(channel.presenceState()).length);
  channel
    .on("presence", { event: "sync" }, publish)
    .on("presence", { event: "join" }, publish)
    .on("presence", { event: "leave" }, publish)
    .subscribe(status => {
      if (status === "SUBSCRIBED") {
        void channel.track({ at: Date.now() }).then(publish);
      } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
        onCount(null);
      }
    });

  const leave = () => {
    void channel.untrack();
    void client.removeChannel(channel);
  };
  window.addEventListener("pagehide", leave);
  return () => {
    window.removeEventListener("pagehide", leave);
    leave();
    onCount(null);
  };
}
