/** 화면에 보이는 서비스 이름입니다. 이름을 바꾸면 여기와 아래 문구만 고치면 됩니다. */
export const site = {
  name: "해돋이 소원",
  title: "해돋이 소원, 밤하늘 소원",
  description: "2027년 소원을 밤하늘에 별로 남겨 보세요. 1월 1일 0시에 폭죽이 터지고 해가 떠요.",
  ogLine: "2027년 소원을 밤하늘에 남겨 보세요",
};

export function siteUrl() {
  const host = process.env.NEXT_PUBLIC_SITE_URL?.trim()
    || process.env.VERCEL_PROJECT_PRODUCTION_URL
    || process.env.VERCEL_URL;
  if (host) {
    try {
      return new URL(/^https?:\/\//.test(host) ? host : `https://${host}`);
    } catch {
      // 잘못 적은 주소 때문에 빌드가 멈추지 않게 합니다.
    }
  }
  return new URL("http://localhost:3000");
}
