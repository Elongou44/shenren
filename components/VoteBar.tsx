"use client";

import { useI18n } from "@/lib/i18n";

/**
 * 对抗式赞踩进度条：红色=赞、蓝色=踩，宽度按各自占比分配，两端同时显示计数。
 * 传入 onVote 时左右半区可点击（左赞右踩），不传则只读展示。
 */
export default function VoteBar({
  likes,
  dislikes,
  myVote = 0,
  onVote,
  disabled = false,
  compact = false,
}: {
  likes: number;
  dislikes: number;
  myVote?: number;
  onVote?: (value: number) => void;
  disabled?: boolean;
  compact?: boolean;
}) {
  const { t } = useI18n();
  const total = likes + dislikes;
  const redPct = total === 0 ? 50 : (likes / total) * 100;
  const bluePct = 100 - redPct;
  const dim = total === 0 ? 0.45 : 1;
  const interactive = typeof onVote === "function";

  return (
    <div
      className={`relative w-full overflow-hidden border-2 border-black bg-gray-100 ${compact ? "h-6" : "h-10"}`}
      aria-label={`${t("赞")} ${likes}，${t("踩")} ${dislikes}`}
    >
      <div
        className="absolute inset-y-0 left-0 bg-marvel-red transition-all duration-300"
        style={{ width: `${redPct}%`, opacity: dim }}
      >
        <div className="vote-texture absolute inset-0" />
      </div>
      <div
        className="absolute inset-y-0 right-0 bg-marvel-blue transition-all duration-300"
        style={{ width: `${bluePct}%`, opacity: dim }}
      >
        <div className="vote-texture absolute inset-0" />
      </div>
      {/* 红蓝分界线 */}
      <div
        className="absolute inset-y-0 w-[3px] bg-white -translate-x-1/2 transition-all duration-300"
        style={{ left: `${redPct}%` }}
      />
      {/* 计数浮在色块之上，半透明底保证任意占比下都可读；选中态只框数字，避免半区按钮白框与颜色分界错位 */}
      <div
        className={`absolute inset-0 flex items-center justify-between px-1 font-comic font-bold text-white pointer-events-none ${compact ? "text-sm" : "text-base"}`}
      >
        <span
          key={`l-${likes}`}
          className={`vote-bump inline-block px-1.5 py-0.5 whitespace-nowrap transition-all ${
            myVote === 1 ? "vote-chip-mine vote-chip-like" : "bg-black/50"
          }`}
          title={myVote === 1 ? t("已认同 · 再点左侧取消") : undefined}
        >
          {myVote === 1 ? "✓ " : ""}👍 {likes}
        </span>
        <span
          key={`d-${dislikes}`}
          className={`vote-bump inline-block px-1.5 py-0.5 whitespace-nowrap transition-all ${
            myVote === -1 ? "vote-chip-mine vote-chip-dislike" : "bg-black/50"
          }`}
          title={myVote === -1 ? t("已反对 · 再点右侧取消") : undefined}
        >
          {dislikes} 👎{myVote === -1 ? " ✓" : ""}
        </span>
      </div>
      {interactive && (
        <>
          <button
            type="button"
            aria-label={t("点赞")}
            title={t("点赞")}
            disabled={disabled}
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); onVote?.(1); }}
            className="absolute inset-y-0 left-0 w-1/2 disabled:cursor-wait focus:outline-none"
          />
          <button
            type="button"
            aria-label={t("点踩")}
            title={t("点踩")}
            disabled={disabled}
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); onVote?.(-1); }}
            className="absolute inset-y-0 right-0 w-1/2 disabled:cursor-wait focus:outline-none"
          />
        </>
      )}
    </div>
  );
}
