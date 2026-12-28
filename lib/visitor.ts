const key = "haedoji-wish:visitor";
let fallback = "";

export function readLocal(name: string) {
  try {
    return localStorage.getItem(name);
  } catch {
    return null;
  }
}

export function writeLocal(name: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(name);
    else localStorage.setItem(name, value);
  } catch {
    // 저장소를 쓸 수 없는 브라우저에서도 서비스는 그대로 동작합니다.
  }
}

/** http 주소로 열면 crypto.randomUUID가 없어서 직접 만듭니다. */
function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = [...bytes].map(byte => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function visitorId() {
  const saved = readLocal(key) || fallback;
  if (saved) return saved;
  fallback = uuid();
  writeLocal(key, fallback);
  return fallback;
}
