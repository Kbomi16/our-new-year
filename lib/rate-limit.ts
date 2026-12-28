const hits = new Map<string, number[]>();

/** 서버 인스턴스 메모리에만 두는 간단한 제한입니다. 허용하면 true를 돌려줍니다. */
export function allow(key: string, max: number, windowMs: number, now = Date.now()) {
  if (hits.size > 5000) {
    for (const [name, times] of hits) if (now - times[times.length - 1] > windowMs) hits.delete(name);
  }
  const recent = (hits.get(key) ?? []).filter(time => now - time < windowMs);
  const allowed = recent.length < max;
  if (allowed) recent.push(now);
  if (recent.length) hits.set(key, recent);
  return allowed;
}

export function clientIp(request: Request) {
  return request.headers.get("x-forwarded-for")?.split(",")[0].trim()
    || request.headers.get("x-real-ip")
    || "unknown";
}
