import type { remaining } from "../lib/clock";

const units = [["days", "일"], ["hours", "시간"], ["minutes", "분"], ["seconds", "초"]] as const;

export default function Countdown({ left, home = false }: { left: ReturnType<typeof remaining> | null; home?: boolean }) {
  return (
    <div className={home ? "countdown countdown-home" : "countdown"} role="timer" aria-label="새해까지 남은 시간">
      {units.map(([key, label]) => (
        <div key={key}><b>{left ? (key === "days" ? left[key] : String(left[key]).padStart(2, "0")) : "--"}</b><span>{label}</span></div>
      ))}
    </div>
  );
}
