export const sparkleWaitMs = 1200;
export const sparkleRetryMs = 800;

export type SparkleGateState = {
  sent: boolean;
  checking: boolean;
  sending: boolean;
  enabled: boolean;
};

/** 시트를 닫았다 열어도 반짝 보내기 잠금이 남도록 한곳에서 관리합니다. */
export function createSparkleGate() {
  let busy = false;
  let lockedUntil = 0;

  return {
    canStart(now: number, state: SparkleGateState) {
      if (!state.enabled || state.sent || state.checking || state.sending || busy) return false;
      return now >= lockedUntil;
    },
    start(now: number) {
      if (busy || now < lockedUntil) return false;
      busy = true;
      lockedUntil = now + sparkleWaitMs;
      return true;
    },
    finish(now: number, failed: boolean) {
      busy = false;
      lockedUntil = failed ? now + sparkleRetryMs : Math.max(lockedUntil, now);
    },
    hold(now: number) {
      busy = true;
      lockedUntil = Math.max(lockedUntil, now);
    },
  };
}

export const sparkleGate = createSparkleGate();
