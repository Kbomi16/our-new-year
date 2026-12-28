import type { remaining } from "../lib/clock";

const units = [["days", "일"], ["hours", "시간"], ["minutes", "분"], ["seconds", "초"]] as const;

export default function Countdown({ left }: { left: ReturnType<typeof remaining> | null }) {
  return (
    <section className="glass countdown" aria-label="새해 해돋이까지 남은 시간">
      <div className="countdown-head"><strong>새해 해돋이까지</strong><span>2027년 1월 1일 0시</span></div>
      <div className="countdown-row" role="timer">
        {units.map(([key, label]) => (
          <div key={key}><b>{left ? (key === "days" ? left[key] : String(left[key]).padStart(2, "0")) : "--"}</b><span>{label}</span></div>
        ))}
      </div>
    </section>
  );
}
