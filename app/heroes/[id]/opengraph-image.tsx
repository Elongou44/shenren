import { ImageResponse } from "next/og";
import { prisma } from "@/lib/db";
import { SITE_NAME_ZH } from "@/lib/site";

export const runtime = "nodejs";
export const alt = "神人争锋 · 抽象神人";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({ params }: { params: { id: string } }) {
  let nickname = "抽象神人";
  let board: string = "black";
  let intro = "来看看这位神人到底怎么回事";
  try {
    const hero = await prisma.hero.findUnique({
      where: { id: params.id },
      select: { nickname: true, board: true, intro: true },
    });
    if (hero) {
      nickname = hero.nickname;
      board = hero.board;
      intro = (hero.intro || "").slice(0, 60) || "来看看这位神人到底怎么回事";
    }
  } catch { /* 回退默认文案 */ }

  const isRed = board === "red";
  const accent = isRed ? "#E62429" : "#111318";

  return new ImageResponse(
    (
      <div style={{
        width: "100%", height: "100%", display: "flex", flexDirection: "column",
        background: "#FFFDF6", border: `14px solid ${accent}`, padding: "48px 60px",
        fontFamily: "sans-serif",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div style={{ background: "#FFD400", border: "5px solid #111", padding: "10px 26px", fontSize: 34, fontWeight: 900, color: "#111" }}>
            {SITE_NAME_ZH}
          </div>
          <div style={{ background: accent, border: "4px solid #111", padding: "10px 24px", fontSize: 30, fontWeight: 900, color: "#fff" }}>
            {isRed ? "🔥 超神榜 · 正能量榜样" : "💀 热瓜榜 · 逆天整活"}
          </div>
        </div>
        <div style={{ display: "flex", marginTop: 44, fontSize: 92, fontWeight: 900, color: isRed ? "#C81E23" : "#111318", lineHeight: 1.15 }}>
          {nickname.length > 12 ? nickname.slice(0, 12) + "…" : nickname}
        </div>
        <div style={{ display: "flex", marginTop: 28, fontSize: 38, color: "#374151", lineHeight: 1.4 }}>
          {intro}
        </div>
        <div style={{ display: "flex", marginTop: "auto", fontSize: 28, color: "#6b7280" }}>
          看整活 · 贴标签 · 发吐槽 —— 神人争锋
        </div>
      </div>
    ),
    size
  );
}
