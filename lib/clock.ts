export const newYear = Date.parse("2027-01-01T00:00:00+09:00");

const zoned = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/;

/** 시간대가 포함된 ISO 문자열만 받습니다. 그 밖의 값은 null입니다. */
export function parseTestTime(value: string | null) {
  // 주소창에 + 를 그대로 적으면 공백으로 바뀌어 들어옵니다.
  const text = value?.trim().replace(/ (\d{2}:\d{2})$/, "+$1") ?? "";
  if (!zoned.test(text)) return null;
  const time = Date.parse(text);
  return Number.isNaN(time) ? null : time;
}

export function remaining(now: number) {
  const seconds = Math.max(0, Math.ceil((newYear - now) / 1000));
  return {
    days: Math.floor(seconds / 86400),
    hours: Math.floor(seconds / 3600) % 24,
    minutes: Math.floor(seconds / 60) % 60,
    seconds: seconds % 60,
  };
}

/** 마지막 10초 동안 10부터 1까지, 그 밖에는 null입니다. */
export function finalCount(now: number) {
  const left = Math.ceil((newYear - now) / 1000);
  return left >= 1 && left <= 10 ? left : null;
}

export type Clock = {
  now: () => number;
  sync: () => Promise<void>;
};

export function createClock(testTime: number | null): Clock {
  let offset = testTime === null ? 0 : testTime - Date.now();
  return {
    now: () => Date.now() + offset,
    async sync() {
      if (testTime !== null) return;
      try {
        const sent = Date.now();
        const response = await fetch("/api/time", { cache: "no-store", signal: AbortSignal.timeout(4000) });
        const received = Date.now();
        const { now } = await response.json() as { now: number };
        if (response.ok && Number.isFinite(now)) offset = now + (received - sent) / 2 - received;
      } catch {
        // 서버 시각을 받지 못하면 지금까지 쓰던 시각을 그대로 씁니다.
      }
    },
  };
}
