"use client";

import { useState } from "react";
import { useI18n } from "@/lib/i18n";
import { absoluteTime } from "@/lib/time";
import type { IntroHistoryItem } from "@/components/detail/types";

/** 变更来源 → 展示标签 */
const SOURCE_LABEL: Record<string, string> = {
  publish: "发布",
  edit: "编辑",
  recheck: "复审",
  adminApprove: "管理员通过",
  adminReturn: "管理员打回",
  backfill: "存量补录",
};

/** 审核结论 → 徽章样式与文案 */
const VERDICT_STYLE: Record<string, { label: string; cls: string }> = {
  active: { label: "通过上架", cls: "bg-green-300 text-black" },
  rejected: { label: "打回待改", cls: "bg-marvel-red text-white" },
  admin: { label: "待管理员确认", cls: "bg-marvel-yellow text-black" },
  reviewing: { label: "待复审", cls: "bg-marvel-energy text-black" },
  pending: { label: "待审核", cls: "bg-gray-300 text-black" },
};

/**
 * 简介历史面板：仅管理员可见。时间线展示每次简介快照，含被打回的版本与理由。
 * 点击「查看历史简介」展开，避免默认占用详情页空间。
 */
export default function IntroHistoryPanel({ history }: { history: IntroHistoryItem[] }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);

  const rejectedCount = history.filter((h) => h.verdict === "rejected").length;

  return (
    <div className="mt-4 border-2 border-black bg-white">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between gap-2 px-3 py-2 bg-marvel-blue text-white font-comic font-bold text-sm hover:bg-marvel-blue/90"
      >
        <span>🕰️ {t("历史简介")}（{history.length} {t("版")}）</span>
        <span className="flex items-center gap-2">
          {rejectedCount > 0 && (
            <span className="text-[11px] bg-marvel-red text-white px-2 py-0.5 cut-corner border border-black">
              {rejectedCount} {t("版被打回")}
            </span>
          )}
          <span className="text-lg leading-none">{open ? "▴" : "▾"}</span>
        </span>
      </button>

      {open && (
        <div className="p-3 space-y-3 max-h-[70vh] overflow-y-auto">
          {history.length === 0 && (
            <p className="text-sm text-gray-500">{t("暂无简介历史记录")}</p>
          )}
          {history.map((h, i) => {
            const v = VERDICT_STYLE[h.verdict] || VERDICT_STYLE.pending;
            return (
              <div
                key={h.id}
                className={`border-2 border-black p-3 cut-corner ${h.verdict === "rejected" ? "bg-red-50" : "bg-gray-50"}`}
              >
                <div className="flex items-center justify-between gap-2 flex-wrap mb-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-comic font-bold text-sm">
                      #{history.length - i} · {t(SOURCE_LABEL[h.source] || h.source)}
                    </span>
                    <span className={`text-[11px] font-bold px-2 py-0.5 cut-corner border border-black ${v.cls}`}>
                      {t(v.label)}
                    </span>
                  </div>
                  <span className="text-[11px] text-gray-500">
                    {absoluteTime(h.createdAt)}
                    {h.actorName ? ` · @${h.actorName}` : ""}
                  </span>
                </div>

                <p className="text-sm text-gray-800 whitespace-pre-wrap break-all leading-relaxed">
                  {h.intro || <span className="text-gray-400 italic">{t("（无简介文字）")}</span>}
                </p>

                {h.introImages.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-2">
                    {h.introImages.map((url, idx) => (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img key={idx} src={url} alt={t("简介图片")} className="w-16 h-16 object-cover border-2 border-black" />
                    ))}
                  </div>
                )}

                {h.introReplayId && (
                  <p className="text-xs text-gray-600 mt-2">
                    🎞️ {t("录像 ID")}：<code className="font-comic text-marvel-blue">{h.introReplayId}</code>
                  </p>
                )}

                {h.reviewFeedback && (
                  <div className="mt-2 border-l-4 border-marvel-red pl-2 text-xs text-gray-700 whitespace-pre-wrap break-all">
                    <span className="font-bold text-marvel-red">{t("审核/打回理由")}：</span>
                    {h.reviewFeedback}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
