import { keywordFor } from "./keywords.ts";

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

export type ShareInput = {
  dawn: boolean;
  total: number;
  wishId?: number;
  memo?: string;
  editable?: boolean;
  keyword?: string;
};

export type ShareTemplate = { id: string; label: string; text: string };

function quote(memo: string) {
  return memo.replace(/\s+/g, " ").trim();
}

/** 시점과 권한에 맞는 공유 문구입니다. 내 소원과 키워드는 수정 권한이 있을 때만 넣습니다. */
export function shareTemplates(input: ShareInput): ShareTemplate[] {
  const templates: ShareTemplate[] = [];
  const canQuote = Boolean(input.editable && input.memo);
  if (canQuote && input.memo) {
    templates.push({
      id: "wish",
      label: "내 소원",
      text: input.dawn
        ? `새해 복 많이 받아. 2027년, 난 이렇게 빌었어. “${quote(input.memo)}”`
        : `2027년, 나는 이렇게 빌었어. “${quote(input.memo)}” 0시에 같이 하늘 보자.`,
    });
  }
  if (input.total > 0) {
    const count = input.total.toLocaleString("ko-KR");
    templates.push({
      id: "count",
      label: "별 개수",
      text: input.dawn
        ? `새해 첫 해가 떴어. 우리 하늘에 별 ${count}개가 떴어. 너도 하나 남겨 줘.`
        : `우리 하늘에 별 ${count}개가 떴어. 너도 하나 남겨 줘. 0시에 같이 보자.`,
    });
  }
  if (input.dawn && canQuote && input.wishId !== undefined) {
    const word = input.keyword ?? keywordFor(input.wishId).word;
    templates.push({
      id: "keyword",
      label: "내 키워드",
      text: `새해 첫 해가 떴어. 내 별에서 2027년 키워드 “${word}” 나왔어. 네 별의 키워드도 확인해 봐.`,
    });
  }
  templates.push({
    id: "invite",
    label: input.dawn ? "새해 인사" : "0시에 같이 보기",
    text: input.dawn
      ? "새해 첫 해가 떴어. 네 별의 키워드를 확인해 봐."
      : "31일 밤 11시 50분부터 여기 있을게. 0시에 같이 하늘 보자.",
  });
  return templates;
}

export function defaultShareText(input: ShareInput) {
  const templates = shareTemplates(input);
  if (!templates.length) return "";
  const index = input.wishId === undefined ? 0 : input.wishId % templates.length;
  return templates[index].text;
}

export function shareText({ dawn, total }: { dawn: boolean; hung?: boolean; total: number }) {
  return defaultShareText({ dawn, total, editable: false });
}

export function threadsUrl(text: string, url: string) {
  return `https://www.threads.com/intent/post?${new URLSearchParams({ text, url })}`;
}

/** 파일 다운로드가 막히는 일이 잦은 앱 안의 브라우저입니다. */
export function isInAppBrowser(agent: string) {
  return /Barcelona|Threads|Instagram|FBAN|FBAV|FB_IAB|KAKAOTALK|NAVER\(inapp|Line\/|; wv\)/i.test(agent);
}

export type ShareImageKind = "wish" | "keyword" | "sky";

/** 새해 이후이고 수정 권한이 있을 때만 내 소원과 키워드 이미지를 고릅니다. */
export function shareImageKind(id: string, dawn: boolean, editable: boolean): ShareImageKind {
  if (dawn && editable && id === "wish") return "wish";
  if (dawn && editable && id === "keyword") return "keyword";
  return "sky";
}

export function shareImageHint(kind: ShareImageKind) {
  if (kind === "wish") return "내 소원 이미지를 저장하거나 공유해요";
  if (kind === "keyword") return "키워드 이미지를 저장하거나 공유해요";
  return "하늘 이미지를 저장하거나 공유해요";
}
