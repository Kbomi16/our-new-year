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
    ? [[0, "#968fdc"], [0.25, "#e596b6"], [0.45, "#ffb590"], [0.58, "#ffe6ad"], [0.581, "#eba98c"], [1, "#b987b6"]]
    : [[0, "#271a69"], [0.25, "#62409a"], [0.45, "#a85ea2"], [0.58, "#dc84a8"], [0.581, "#4a1748"], [1, "#6b2850"]];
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
  const title = dawn ? "새해 복 많이 받으세요" : "2027년 소원을 띄워요";
  const count = `함께 띄운 풍등 ${total.toLocaleString("ko-KR")}개`;
  await Promise.all(["700 84px", "600 44px"].map(font =>
    document.fonts.load(`${font} 'Pretendard Variable'`, `해돋이 소원${title}${count}${host}`))).catch(() => {});

  const ink = dawn ? "#3b1f63" : "#fff8ec";
  const shade = dawn ? "255, 240, 224" : "28, 12, 58";
  const top = context.createLinearGradient(0, 0, 0, 620);
  top.addColorStop(0, `rgba(${shade}, 0.62)`);
  top.addColorStop(1, `rgba(${shade}, 0)`);
  context.fillStyle = top;
  context.fillRect(0, 0, width, 620);
  const bottom = context.createLinearGradient(0, height - 460, 0, height);
  bottom.addColorStop(0, `rgba(${shade}, 0)`);
  bottom.addColorStop(1, `rgba(${shade}, 0.72)`);
  context.fillStyle = bottom;
  context.fillRect(0, height - 460, width, 460);

  context.fillStyle = ink;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.font = `600 44px ${family}`;
  context.fillText("해돋이 소원", width / 2, 170);
  context.font = `700 84px ${family}`;
  context.fillText(title, width / 2, 280, width - 120);
  context.font = `600 48px ${family}`;
  context.fillText(count, width / 2, height - 220);
  context.font = `600 34px ${family}`;
  context.globalAlpha = 0.85;
  context.fillText(host, width / 2, height - 146, width - 120);
  context.globalAlpha = 1;

  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("poster");
  return new File([blob], dawn ? "haedoji-2027.png" : "haedoji-wish.png", { type: "image/png" });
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
