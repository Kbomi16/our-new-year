import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { site } from "../lib/site";

export const alt = "남색에서 분홍으로 물든 하늘과 호수 위로 금빛 풍등이 떠오르는 해돋이 소원";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** DB를 읽지 않고, 실제 3D 하늘을 찍어 둔 배경에 글자만 올립니다. */
export default async function Image() {
  const [bold, medium, shot] = await Promise.all(
    ["fonts/Pretendard-Bold.otf", "fonts/Pretendard-Medium.otf", "og-sky.jpg"].map(name => readFile(join(process.cwd(), "app", name))),
  );
  return new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", position: "relative", fontFamily: "Pretendard", color: "#fff8ec" }}>
        <img src={`data:image/jpeg;base64,${shot.toString("base64")}`} alt="" width={1200} height={630} style={{ position: "absolute", top: 0, left: 0 }} />
        <div style={{ display: "flex", position: "absolute", top: 0, left: 0, width: 1200, height: 630, background: "linear-gradient(90deg, rgba(33, 16, 82, 0.9), rgba(52, 22, 92, 0.7) 45%, rgba(60, 24, 96, 0) 78%)" }} />
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", padding: "0 0 24px 84px", height: "100%", position: "relative" }}>
          <span style={{ fontSize: 100, fontWeight: 700, letterSpacing: -4, lineHeight: 1.15 }}>{site.name}</span>
          <span style={{ marginTop: 22, fontSize: 36, fontWeight: 500, letterSpacing: -1 }}>2027년 소원을 하늘에 띄워 보세요</span>
          <span style={{ marginTop: 34, fontSize: 26, fontWeight: 500, color: "#ffd98f" }}>1월 1일 0시, 모두의 풍등과 함께 해가 떠요</span>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Pretendard", data: bold, weight: 700, style: "normal" },
        { name: "Pretendard", data: medium, weight: 500, style: "normal" },
      ],
    },
  );
}
