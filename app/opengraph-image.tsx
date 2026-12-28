import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { site } from "../lib/site";

export const alt = "남색 밤하늘과 은하수, 산과 호수가 있는 해돋이 소원";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const stars = [
  [860, 78, 5], [980, 120, 3], [1088, 64, 4], [740, 150, 3], [910, 188, 6],
  [1040, 210, 3], [690, 96, 4], [1120, 168, 3], [800, 230, 3], [960, 250, 4],
  [1148, 280, 3], [640, 200, 3], [880, 300, 3], [1020, 320, 5], [760, 280, 3],
];

/** DB를 읽지 않고 밤하늘, 은하수, 별, 산, 호수를 그립니다. */
export default async function Image() {
  const [bold, medium] = await Promise.all(
    ["fonts/Pretendard-Bold.otf", "fonts/Pretendard-Medium.otf"].map(name => readFile(join(process.cwd(), "app", name))),
  );
  return new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", position: "relative", fontFamily: "Pretendard", color: "#f4f6fb", background: "linear-gradient(180deg, #050814 0%, #10183a 48%, #2a3168 72%, #14182c 73%, #070914 100%)" }}>
        <div style={{ display: "flex", position: "absolute", top: 70, left: 520, width: 760, height: 90, borderRadius: 80, background: "linear-gradient(90deg, rgba(180,190,230,0), rgba(190,198,235,0.28), rgba(180,190,230,0))", transform: "rotate(-18deg)" }} />
        {stars.map(([left, top, side]) => (
          <div key={`${left}-${top}`} style={{ display: "flex", position: "absolute", left, top, width: side, height: side, borderRadius: 99, background: "#fff", boxShadow: "0 0 10px rgba(255,255,255,0.8)" }} />
        ))}
        <div style={{ display: "flex", position: "absolute", left: 0, right: 0, top: 390, height: 90, background: "#1a2148" }} />
        <div style={{ display: "flex", position: "absolute", left: -40, top: 430, width: 520, height: 160, borderRadius: "50% 50% 0 0", background: "#12182f" }} />
        <div style={{ display: "flex", position: "absolute", left: 280, top: 418, width: 640, height: 180, borderRadius: "50% 50% 0 0", background: "#0c1226" }} />
        <div style={{ display: "flex", position: "absolute", left: 760, top: 440, width: 520, height: 150, borderRadius: "50% 50% 0 0", background: "#10162c" }} />
        <div style={{ display: "flex", position: "absolute", left: 0, right: 0, top: 500, height: 130, background: "linear-gradient(180deg, #1c2448, #070914)" }} />
        <div style={{ display: "flex", position: "absolute", top: 0, left: 0, width: 760, height: 630, background: "linear-gradient(90deg, rgba(5, 8, 20, 0.92), rgba(5, 8, 20, 0.55) 62%, rgba(5, 8, 20, 0))" }} />
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", padding: "0 0 24px 84px", height: "100%", position: "relative" }}>
          <span style={{ fontSize: 92, fontWeight: 700, letterSpacing: -4, lineHeight: 1.15 }}>{site.name}</span>
          <span style={{ marginTop: 22, fontSize: 34, fontWeight: 500, letterSpacing: -1 }}>{site.ogLine}</span>
          <span style={{ marginTop: 28, fontSize: 24, fontWeight: 500, color: "#c5d0f0" }}>1월 1일 0시, 폭죽이 터지고 해가 떠요</span>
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
