"use client";

import { useState } from "react";
import { useI18n } from "@/lib/i18n";

/** 报告疑虑按钮 + 弹窗：神人详情与吐槽共用，提交给管理员核实 */
export default function ReportButton({ type, targetId, targetLabel, compact = false, noAuto = false }: { type: "hero" | "comment" | "reply"; targetId: string; targetLabel?: string; compact?: boolean; noAuto?: boolean }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const clean = reason.trim();
    if (clean.length < 5) return setMsg(t("疑虑内容至少 5 个字，请描述清楚"));
    setBusy(true);
    setMsg("");
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, targetId, reason: clean }),
      });
      const d = await res.json();
      if (d.ok) {
        setReason("");
        setOpen(false);
        alert(d.message || t("疑虑已提交，感谢你帮助维护社区"));
      } else setMsg(d.error);
    } catch {
      setMsg(t("网络错误，请稍后重试"));
    } finally {
      setBusy(false);
    }
  }

  const hint = type === "hero"
    ? t("觉得这位神人有问题？欢迎向管理员反馈")
    : type === "reply"
      ? t("觉得这条回复有问题？欢迎向管理员反馈")
      : t("觉得这条吐槽有问题？欢迎向管理员反馈");

  return (
    <>
      <span className={`inline-flex items-center gap-2 ${compact || noAuto ? "" : "ml-auto"}`}>
        {!compact && <span className="hidden sm:inline text-xs text-gray-400 whitespace-nowrap">{hint}</span>}
        <button
          onClick={() => { setMsg(""); setOpen(true); }}
          className="text-sm text-gray-500 hover:text-marvel-red font-bold whitespace-nowrap shrink-0"
          title={t("向管理员报告这条内容的疑虑")}
        >
          🚩 {t("报告疑虑")}
        </button>
      </span>
      {open && (
        <div className="veil-glass fixed inset-0 z-50 flex items-center justify-center p-4" onClick={() => !busy && setOpen(false)}>
          <div className="glass-panel card-comic glass-pop p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <h2 className="font-comic text-2xl text-marvel-red mb-2">🚩 {t("报告疑虑")}</h2>
            {targetLabel && <p className="text-sm text-gray-600 mb-3 break-all">{t("举报对象：")}<b>{targetLabel}</b></p>}
            <div className="bg-blue-50 border-2 border-blue-300 cut-corner p-3 mb-4">
              <p className="font-bold text-sm text-marvel-blue mb-1">💡 {t("放心举报")}</p>
              <p className="text-sm text-gray-800 leading-relaxed">
                {t("大胆反馈你的疑虑就好，管理员会认真核实每一条举报。你的每一次反馈都在帮助社区变得更好。")}
              </p>
            </div>
            <form onSubmit={submit} className="space-y-3">
              <div>
                <label className="block font-bold mb-1">{t("疑虑内容（5-500字）")}</label>
                <textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder={t("请具体描述你认为的问题，便于管理员核实...")}
                  maxLength={500}
                  rows={5}
                  className="w-full px-3 py-2 border-2 border-black rounded-sm focus:outline-none focus:ring-2 focus:ring-marvel-red resize-none"
                />
                <div className="text-right text-xs text-gray-500">{reason.length}/500</div>
              </div>
              {msg && <p className="text-marvel-red font-bold text-sm">{msg}</p>}
              <div className="flex gap-2">
                <button type="submit" disabled={busy} className="btn-comic bg-marvel-red text-white px-6 py-2 disabled:opacity-60">
                  {busy ? t("提交中...") : t("提交举报")}
                </button>
                <button type="button" onClick={() => setOpen(false)} disabled={busy} className="btn-comic bg-white px-6 py-2">{t("取消")}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
