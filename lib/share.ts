export function shareUrl() {
  const site = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (site) {
    try {
      return new URL(/^https?:\/\//.test(site) ? site : `https://${site}`).origin;
    } catch {
      // 잘못 적은 주소는 무시하고 현재 주소를 씁니다.
    }
  }
  return location.origin;
}

export function shareText({ dawn, hung, total }: { dawn: boolean; hung: boolean; total: number }) {
  if (dawn) {
    return total > 0
      ? `새해 복 많이 받으세요. 우리 함께 풍등 ${total.toLocaleString("ko-KR")}개를 띄웠어요.`
      : "새해 복 많이 받으세요. 해돋이 하늘에 첫 소원을 띄워 보세요.";
  }
  return hung
    ? "2027년 소원을 풍등으로 띄웠어요. 함께 하늘에 소원을 날려 보세요."
    : "2027년 소원을 풍등에 담아 하늘에 띄우고 있어요. 함께 소원을 날려 보세요.";
}

export function threadsUrl(text: string, url: string) {
  return `https://www.threads.com/intent/post?${new URLSearchParams({ text, url })}`;
}

/** 파일 다운로드가 막히는 일이 잦은 앱 안의 브라우저입니다. */
export function isInAppBrowser(agent: string) {
  return /Barcelona|Threads|Instagram|FBAN|FBAV|FB_IAB|KAKAOTALK|NAVER\(inapp|Line\/|; wv\)/i.test(agent);
}
