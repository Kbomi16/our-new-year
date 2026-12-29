import { site } from "./site.ts";

export const posterSize = { width: 1080, height: 1920 };

const family = "'Pretendard Variable', Pretendard, sans-serif";

/** WebGL을 쓸 수 없을 때 대신 쓰는 하늘입니다. */
function plainSky(dawn: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = posterSize.width;
  canvas.height = posterSize.height;
  const context = canvas.getContext("2d")!;
  const gradient = context.createLinearGradient(0, 0, 0, canvas.height);
  const stops: [number, string][] = dawn
    ? [[0, "#4d6bc7"], [0.4, "#9e99dc"], [0.66, "#fdc795"], [0.7, "#5a4a66"], [1, "#2a2438"]]
    : [[0, "#02030a"], [0.45, "#070b1c"], [0.66, "#161a3a"], [0.7, "#0a0d22"], [1, "#05081a"]];
  for (const [at, color] of stops) gradient.addColorStop(at, color);
  context.fillStyle = gradient;
  context.fillRect(0, 0, canvas.width, canvas.height);
  return canvas;
}

/** 다른 사람의 닉네임과 소원은 넣지 않습니다. */
export async function makePoster(shot: HTMLCanvasElement | null, { dawn, total, host }: { dawn: boolean; total: number; host: string }) {
  const canvas = shot ?? plainSky(dawn);
  const context = canvas.getContext("2d")!;
  const { width, height } = posterSize;
  const title = dawn ? "새해 복 많이 받으세요" : "2027년 소원을 밤하늘에";
  const count = `함께 띄운 별 ${total.toLocaleString("ko-KR")}개`;
  await Promise.all(["700 80px", "600 40px"].map(font =>
    document.fonts.load(`${font} 'Pretendard Variable'`, `${site.name}${title}${count}${host}`))).catch(() => {});

  const top = context.createLinearGradient(0, 0, 0, 520);
  top.addColorStop(0, "rgba(2, 3, 10, 0.6)");
  top.addColorStop(1, "rgba(2, 3, 10, 0)");
  context.fillStyle = top;
  context.fillRect(0, 0, width, 520);
  const bottom = context.createLinearGradient(0, height - 560, 0, height);
  bottom.addColorStop(0, "rgba(2, 3, 10, 0)");
  bottom.addColorStop(1, "rgba(2, 3, 10, 0.85)");
  context.fillStyle = bottom;
  context.fillRect(0, height - 560, width, 560);

  context.fillStyle = "#fff";
  context.textAlign = "left";
  context.textBaseline = "alphabetic";
  context.font = `600 40px ${family}`;
  context.fillText(site.name, 80, 170);
  context.font = `700 80px ${family}`;
  context.fillText(title, 80, height - 330, width - 160);
  context.font = `600 44px ${family}`;
  context.fillText(count, 80, height - 240);
  context.font = `500 34px ${family}`;
  context.globalAlpha = 0.75;
  context.fillText(host, 80, height - 170, width - 160);
  context.globalAlpha = 1;

  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("poster");
  return new File([blob], dawn ? "wish-sky-2027.png" : "wish-sky.png", { type: "image/png" });
}

/** 해돋이 배경에 키워드만 그립니다. 다른 사람의 닉네임과 소원은 넣지 않습니다. */
export async function makeKeywordPoster(keyword: string, line: string, host: string) {
  const canvas = plainSky(true);
  const context = canvas.getContext("2d")!;
  const { width, height } = posterSize;
  await Promise.all(["700 96px", "600 40px", "500 36px"].map(font =>
    document.fonts.load(`${font} 'Pretendard Variable'`, `${site.name}2027${keyword}${line}${host}`))).catch(() => {});

  context.fillStyle = "#fff";
  context.textAlign = "left";
  context.textBaseline = "alphabetic";
  context.font = `600 40px ${family}`;
  context.fillText(site.name, 80, 170);
  context.font = `600 36px ${family}`;
  context.globalAlpha = 0.8;
  context.fillText("2027", 80, 980);
  context.globalAlpha = 1;
  context.font = `700 96px ${family}`;
  context.fillText(keyword, 80, 1100, width - 160);
  context.font = `500 40px ${family}`;
  context.fillText(line, 80, 1180, width - 160);
  context.font = `500 34px ${family}`;
  context.globalAlpha = 0.75;
  context.fillText(host, 80, height - 170, width - 160);
  context.globalAlpha = 1;

  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("poster");
  return new File([blob], "wish-sky-2027-keyword.png", { type: "image/png" });
}

function wrapText(context: CanvasRenderingContext2D, text: string, maxWidth: number) {
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    let line = "";
    for (const char of paragraph) {
      const next = line + char;
      if (line && context.measureText(next).width > maxWidth) {
        lines.push(line);
        line = char;
      } else {
        line = next;
      }
    }
    lines.push(line);
  }
  return lines;
}

/** 내 소원만 넣습니다. 다른 사람의 닉네임과 소원은 넣지 않습니다. */
export async function makeMyWishPoster({ memo, dawn, keyword, host }: {
  memo: string; dawn: boolean; keyword?: string; host: string;
}) {
  const canvas = plainSky(dawn);
  const context = canvas.getContext("2d")!;
  const { width, height } = posterSize;
  const title = dawn ? "2027년에 띄운 내 소원" : "2027년, 나의 소원";
  await Promise.all(["700 72px", "600 40px", "500 36px"].map(font =>
    document.fonts.load(`${font} 'Pretendard Variable'`, `${site.name}${title}${memo}${keyword ?? ""}${host}`))).catch(() => {});

  context.fillStyle = "#fff";
  context.textAlign = "left";
  context.textBaseline = "alphabetic";
  context.font = `600 40px ${family}`;
  context.fillText(site.name, 80, 170);
  context.font = `700 64px ${family}`;
  context.fillText(title, 80, 280, width - 160);

  let size = 56;
  let lines: string[] = [];
  for (; size >= 32; size -= 4) {
    context.font = `600 ${size}px ${family}`;
    lines = wrapText(context, memo, width - 160);
    if (lines.length * (size + 16) <= 720) break;
  }
  context.font = `600 ${size}px ${family}`;
  lines.forEach((line, index) => context.fillText(line, 80, 420 + index * (size + 16), width - 160));

  if (dawn && keyword) {
    context.font = `600 36px ${family}`;
    context.globalAlpha = 0.86;
    context.fillText(`2027년 키워드  ${keyword}`, 80, height - 280, width - 160);
    context.globalAlpha = 1;
  }
  context.font = `500 34px ${family}`;
  context.globalAlpha = 0.75;
  context.fillText(host, 80, height - 170, width - 160);
  context.globalAlpha = 1;

  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("poster");
  return new File([blob], dawn ? "wish-sky-2027-my-wish.png" : "wish-sky-my-wish.png", { type: "image/png" });
}

export function download(file: File) {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  document.body.append(link);
  link.click();
  link.remove();
  // 바로 지우면 일부 브라우저에서 다운로드가 취소됩니다.
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
