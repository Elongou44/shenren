"use client";

import { useState } from "react";
import { useI18n } from "@/lib/i18n";

/**
 * 发布者自助整改复核：「我已整改完成」。
 * 仅在「整改冻结 + 发布者本人」时由 HeroDetail 渲染。
 * 点击后即时交 AI 复核当前内容：达标则后端自动结案+解冻并回传 unfrozen=true，
 * 未达标则保持冻结，回传 reason 供当事人继续整改。
 */
export default function SelfRectifyPanel({
  heroId,
  onUnfrozen,
}: {
  heroId: string;
  onUnfrozen: () => void;
}) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [ok, setOk] = useState(false);

  async function submit() {
    if (busy) return;
    setBusy(true);
    setMsg("");
    setOk(false);
    try {
      const res = await fetch("/api/hero-rectify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ heroId }),
      });
      const d = await res.json();
      if (!res.ok || d.error) {
        setMsg(d.error || t("复核失败，请稍后再试"));
      } else if (d.ok && d.compliant) {
        setOk(true);
        setMsg(t("复核通过，整改已完成，神人已解除冻结"));
        onUnfrozen();
      } else {
        // 未达标：保持冻结，展示 AI 理由
        setMsg(`${t("AI 复核认为仍有下列问题需要整改：")}${d.reason || t("请继续修改或删除相关内容后再试")}`);
      }
    } catch {
      setMsg(t("网络错误，请稍后重试"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="relative z-10 mt-3 border-2 border-marvel-blue bg-white/90 p-3 cut-corner text-left">
      <p className="font-comic text-sm font-bold text-marvel-blue-dark mb-1">
        ✅ {t("我是发布者，我已整改完成")}
      </p>
      <p className="text-xs text-gray-600 mb-2">
        {t("修改好简介或删除相关内容后点击，AI 将立即复核；达标后自动解除冻结。")}
      </p>
      <button
        type="button"
        onClick={submit}
        disabled={busy}
        className="btn-comic bg-marvel-blue text-white px-4 py-1.5 text-sm disabled:opacity-60"
      >
        {busy ? `⏳ ${t("AI 复核中...")}` : `✅ ${t("我已整改完成，提交复核")}`}
      </button>
      {msg && (
        <p className={`text-xs font-bold mt-2 ${ok ? "text-green-700" : "text-marvel-red"}`}>
          {msg}
        </p>
      )}
    </div>
  );
}
