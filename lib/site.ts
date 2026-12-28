export const site = {
  name: "해돋이 소원",
  title: "해돋이 소원, 풍등 하늘",
  description: "2027년 소원을 풍등에 담아 하나의 하늘에 함께 띄워 보세요. 1월 1일 0시에 해가 떠요.",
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
