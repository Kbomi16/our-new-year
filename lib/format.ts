const date = new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", month: "long", day: "numeric" });
const full = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul", year: "numeric", month: "long", day: "numeric", hour: "numeric", minute: "2-digit",
});

/** 별 상세에 쓰는 "12월 28일" 형식입니다. */
export function formatDay(time: number) {
  return date.format(time);
}

export function formatDate(time: number) {
  return full.format(time);
}

/** "0일 남았어요"가 나오지 않게 남은 시간에 맞춰 문구를 고릅니다. */
export function untilText({ days, hours, minutes }: { days: number; hours: number; minutes: number }) {
  if (days > 0) return `새해까지 ${days}일 남았어요`;
  if (hours > 0) return `새해까지 ${hours}시간 남았어요`;
  return `새해까지 ${Math.max(1, minutes)}분 남았어요`;
}
