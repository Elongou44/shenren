"use client";

import { useState } from "react";
import QRCode from "qrcode";
import { useI18n } from "@/lib/i18n";
import { absoluteUrl, SITE_NAME_ZH } from "@/lib/site";

export type ShareData = {
  id: string;
  nickname: string;
  board: "red" | "black";
  intro?: string | null;
  hotComment?: string | null;
  likes: number;
  dislikes: number;
  hot: number;
  netRank?: number;
  netTotal?: number;
};

const W = 750;
const H = 1180;

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const ch of Array.from(text)) {
    const test = line + ch;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = ch;
      if (lines.length >= maxLines) break;
    } else {
      line = test;
    }
  }
  if (line && lines.length < maxLines) lines.push(line);
  return lines;
}

/** 生成竖版漫画风分享图，返回 dataURL */
async function drawShareCard(d: ShareData): Promise<string> {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  const isRed = d.board === "red";
  const accent = isRed ? "#E62429" : "#111318";
  const accentName = isRed ? "超神榜" : "热瓜榜";
  const net = d.likes - d.dislikes;
  const rank = d.netRank ?? 0;
  const total = d.netTotal ?? 0;

  // 背景：米白纸 + 顶部能量色带
  ctx.fillStyle = "#FFFDF6";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#FFD400";
  ctx.fillRect(0, 0, W, 16);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 16, W, 8);

  // 网点底纹（淡）
  ctx.fillStyle = "rgba(17,19,24,0.045)";
  for (let y = 40; y < H - 40; y += 26) {
    for (let x = 24; x < W - 24; x += 26) {
      ctx.beginPath();
      ctx.arc(x, y, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 外硬边框
  ctx.strokeStyle = "#111318";
  ctx.lineWidth = 10;
  ctx.strokeRect(18, 40, W - 36, H - 80);

  // 站点头
  ctx.fillStyle = "#111318";
  ctx.fillRect(40, 58, W - 80, 88);
  ctx.fillStyle = "#FFF";
  ctx.font = "900 46px system-ui, 'Microsoft YaHei', sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(SITE_NAME_ZH, W / 2, 103);

  // 榜单徽章
  ctx.fillStyle = accent;
  ctx.fillRect(W / 2 - 150, 166, 300, 50);
  ctx.strokeStyle = "#111318";
  ctx.lineWidth = 4;
  ctx.strokeRect(W / 2 - 150, 166, 300, 50);
  ctx.fillStyle = "#FFF";
  ctx.font = "900 28px system-ui, 'Microsoft YaHei', sans-serif";
  ctx.fillText(`${accentName} · 抽象神人`, W / 2, 192);

  // 昵称（最多两行）
  ctx.font = "900 70px system-ui, 'Microsoft YaHei', sans-serif";
  const nameToDraw = wrapText(ctx, d.nickname, W - 110, 2);
  ctx.fillStyle = isRed ? "#C81E23" : "#111318";
  let ny = 288;
  for (const ln of nameToDraw) {
    ctx.fillText(ln, W / 2, ny);
    ny += 80;
  }

  // 净值排名牌（TOP1/2/3 金银铜特殊配色）
  const rankY = ny + 16;
  const medal = ["#FFD400", "#C9CDD2", "#CD7F32"];
  const badgeFill = rank >= 1 && rank <= 3 ? medal[rank - 1] : "#FFF4CC";
  ctx.fillStyle = badgeFill;
  ctx.fillRect(W / 2 - 205, rankY, 410, 68);
  ctx.strokeStyle = "#111318";
  ctx.lineWidth = 4;
  ctx.strokeRect(W / 2 - 205, rankY, 410, 68);
  ctx.fillStyle = "#111318";
  ctx.textAlign = "center";
  ctx.font = "900 52px system-ui, 'Microsoft YaHei', sans-serif";
  ctx.fillText(rank > 0 ? `NO.${rank}` : "—", W / 2 - 122, rankY + 47);
  ctx.textAlign = "left";
  ctx.font = "900 27px system-ui, 'Microsoft YaHei', sans-serif";
  ctx.fillText("净值排名", W / 2 - 16, rankY + 27);
  ctx.fillStyle = "#555";
  ctx.font = "700 19px system-ui, 'Microsoft YaHei', sans-serif";
  ctx.fillText(`净值 ${net >= 0 ? "+" : ""}${net} · 榜单 ${total} 人`, W / 2 - 16, rankY + 58);

  // 分隔线
  const lineY = rankY + 68 + 24;
  ctx.strokeStyle = "#111318";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(70, lineY);
  ctx.lineTo(W - 70, lineY);
  ctx.stroke();

  // 简介 / 热门吐槽
  const body = (d.intro && d.intro.trim()) || (d.hotComment && d.hotComment.trim()) || "来看看这位抽象神人到底怎么回事";
  const label = d.intro && d.intro.trim() ? "神人简介" : "热门吐槽";
  ctx.fillStyle = "#E62429";
  ctx.font = "800 29px system-ui, 'Microsoft YaHei', sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(label, 70, lineY + 44);
  ctx.fillStyle = "#2b2f36";
  ctx.font = "500 33px system-ui, 'Microsoft YaHei', sans-serif";
  const bodyLines = wrapText(ctx, body, W - 140, 4);
  let by = lineY + 96;
  for (const ln of bodyLines) {
    ctx.fillText(ln, 70, by);
    by += 46;
  }

  // 数据条（固定底部，整体位于外框内：外框底边 H-40）—— 4 列：认同/反对/净值/热度
  const statsY = H - 360;
  ctx.fillStyle = "#FFF4CC";
  ctx.fillRect(40, statsY, W - 80, 92);
  ctx.strokeStyle = "#111318";
  ctx.lineWidth = 4;
  ctx.strokeRect(40, statsY, W - 80, 92);
  const cols = [
    { label: "认同", value: String(d.likes), color: "#111318", x: W / 2 - 255 },
    { label: "反对", value: String(d.dislikes), color: "#111318", x: W / 2 - 85 },
    { label: "净值", value: `${net >= 0 ? "+" : ""}${net}`, color: net >= 0 ? "#C81E23" : "#1D4ED8", x: W / 2 + 85 },
    { label: "热度", value: String(d.hot), color: "#111318", x: W / 2 + 255 },
  ];
  ctx.textAlign = "center";
  for (const c of cols) {
    ctx.fillStyle = c.color;
    ctx.font = "900 40px system-ui, 'Microsoft YaHei', sans-serif";
    ctx.fillText(c.value, c.x, statsY + 38);
    ctx.fillStyle = "#6b7280";
    ctx.font = "700 23px system-ui, 'Microsoft YaHei', sans-serif";
    ctx.fillText(c.label, c.x, statsY + 74);
  }

  // 二维码 + 引导语（整体落在外框内，底部留 34px 呼吸空间）
  const qrSize = 148;
  const qrX = 68;
  const qrY = H - 232;
  ctx.fillStyle = "#FFF";
  ctx.fillRect(qrX - 10, qrY - 10, qrSize + 20, qrSize + 20);
  const qrDataUrl = await QRCode.toDataURL(absoluteUrl(`/heroes/${d.id}`), {
    width: qrSize,
    margin: 0,
    color: { dark: "#111318", light: "#FFFFFF" },
  });
  const qrImg = new Image();
  await new Promise<void>((resolve, reject) => {
    qrImg.onload = () => resolve();
    qrImg.onerror = reject;
    qrImg.src = qrDataUrl;
  });
  ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);

  const textX = qrX + qrSize + 30;
  ctx.fillStyle = "#111318";
  ctx.textAlign = "left";
  ctx.font = "900 38px system-ui, 'Microsoft YaHei', sans-serif";
  ctx.fillText("扫码围观这位神人", textX, qrY + 50);
  ctx.fillStyle = "#E62429";
  ctx.font = "800 26px system-ui, 'Microsoft YaHei', sans-serif";
  ctx.fillText("神人争锋 · 漫威争锋快乐老家", textX, qrY + 98);
  ctx.fillStyle = "#6b7280";
  ctx.font = "600 22px system-ui, 'Microsoft YaHei', sans-serif";
  ctx.fillText("看整活 · 贴标签 · 发吐槽", textX, qrY + 134);

  return canvas.toDataURL("image/png");
}

export default function ShareCardButton({ data, compact = false }: { data: ShareData; compact?: boolean }) {
  const { t } = useI18n();
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function open() {
    if (busy) return;
    setBusy(true);
    setErr("");
    try {
      const url = await drawShareCard(data);
      setPreview(url);
    } catch {
      setErr(t("生成失败，请重试"));
    } finally {
      setBusy(false);
    }
  }

  function download() {
    if (!preview) return;
    const a = document.createElement("a");
    a.href = preview;
    a.download = `神人争锋-${data.nickname.replace(/[\\/:*?"<>|]/g, "")}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  return (
    <>
      <button
        type="button"
        onClick={(e) => { e.preventDefault(); e.stopPropagation(); open(); }}
        className={compact
          ? "text-sm text-marvel-blue font-bold hover:underline whitespace-nowrap"
          : "btn-comic bg-marvel-yellow text-black border-2 border-black px-4 py-2 font-comic text-sm cut-corner hover:brightness-95"}
        aria-label={t("生成分享图")}
        disabled={busy}
      >
        📤 {busy ? t("生成中…") : t("生成分享图")}
      </button>

      {err && <span className="ml-2 text-xs text-marvel-red">{err}</span>}

      {preview && (
        <div
          className="fixed inset-0 z-[120] bg-black/70 flex flex-col items-center justify-center p-4 gap-3"
          onClick={() => setPreview(null)}
          role="dialog"
          aria-modal="true"
        >
          <img src={preview} alt={t("分享图预览")} className="max-h-[72vh] max-w-full border-4 border-black shadow-xl" />
          <div className="flex gap-3" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={download}
              className="btn-comic bg-marvel-red text-white border-2 border-black px-6 py-2 font-comic cut-corner"
            >
              💾 {t("下载图片")}
            </button>
            <button
              type="button"
              onClick={() => setPreview(null)}
              className="btn-comic bg-white text-black border-2 border-black px-6 py-2 font-comic cut-corner"
            >
              {t("关闭")}
            </button>
          </div>
          <p className="text-white/80 text-xs text-center">{t("长按图片或点下载，分享到群里 / 朋友圈 / B站评论区")}</p>
        </div>
      )}
    </>
  );
}
