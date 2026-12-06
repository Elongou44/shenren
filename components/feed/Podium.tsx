"use client";

import Link from "next/link";
import VoteBar from "@/components/VoteBar";
import { useI18n } from "@/lib/i18n";
import CreatorLine from "./CreatorLine";
import HeroAvatar from "./HeroAvatar";
import type { HeroData } from "./types";

/** 领奖台样式配置：2-1-3 排列，金银铜台座高低差 */
const PODIUM_CONFIG: Record<
  number,
  { crown: string; color: string; text: string; pedestal: string; order: number }
> = {
  1: {
    crown: "👑",
    color: "from-yellow-300 to-marvel-energy",
    text: "text-black",
    pedestal: "h-20 md:h-28",
    order: 1,
  },
  2: {
    crown: "🥈",
    color: "from-gray-200 to-gray-400",
    text: "text-gray-800",
    pedestal: "h-14 md:h-20",
    order: 0,
  },
  3: {
    crown: "🥉",
    color: "from-orange-300 to-amber-600",
    text: "text-white",
    pedestal: "h-10 md:h-14",
    order: 2,
  },
};

/** 当前排序对应的领奖台标题/说明/维度标签，避免把「最新」误读成热度或净值榜 */
function podiumCopy(t: (s: string) => string, sort: "hot" | "time" | "net") {
  if (sort === "hot") {
    return { title: t("🔥 热度 TOP 3"), hint: t("按热度值由高到低排列"), dim: t("热度") };
  }
  if (sort === "net") {
    return { title: t("⚖️ 净值 TOP 3"), hint: t("按赞同减反对的净值由高到低排列"), dim: t("净值") };
  }
  return { title: t("🕐 最新发布 TOP 3"), hint: t("按发布时间排列，最新发布的排在前面"), dim: t("最新") };
}

export default function Podium({
  heroes,
  onVote,
  voteDisabledId,
  backUrl = "/",
  sort = "time",
}: {
  heroes: { data: HeroData; rank: number }[];
  onVote?: (heroId: string, value: number) => void;
  voteDisabledId?: string | null;
  backUrl?: string;
  sort?: "hot" | "time" | "net";
}) {
  const { t } = useI18n();
  const copy = podiumCopy(t, sort);
  const byRank = new Map(heroes.map((h) => [h.rank, h]));
  // 视觉顺序：亚军(左) → 冠军(中) → 季军(右)
  const display = [2, 1, 3].map((r) => byRank.get(r)).filter(Boolean) as {
    data: HeroData;
    rank: number;
  }[];

  return (
    <section className="mb-10" aria-label={t("前三名领奖台")}>
      {/* 标题横幅：随当前排序动态变化，避免把「最新」误读成热度/净值榜 */}
      <div className="flex flex-col items-center justify-center gap-1 mb-6">
        <div className="flex items-center justify-center gap-3">
          <span className="h-1 w-10 md:w-20 bg-black" />
          <h2 className="font-comic text-2xl md:text-4xl text-marvel-red comic-title">{copy.title}</h2>
          <span className="h-1 w-10 md:w-20 bg-black" />
        </div>
        <p className="text-xs md:text-sm text-black font-bold bg-marvel-yellow border-2 border-black cut-corner px-3 py-1">
          {copy.hint}
        </p>
      </div>

      <div className="flex items-end justify-center gap-2 md:gap-4 max-w-3xl mx-auto">
        {display.map((entry, i) => {
          const cfg = PODIUM_CONFIG[entry.rank];
          const hero = entry.data;
          const isChampion = entry.rank === 1;
          return (
            <Link
              key={hero.id}
              href={`/heroes/${hero.id}?from=${encodeURIComponent(backUrl)}`}
              className={`block group flex-1 min-w-0 rise-in ${isChampion ? "order-2" : entry.rank === 2 ? "order-1" : "order-3"}`}
              style={{ animationDelay: `${i * 120}ms` }}
            >
              <div className="flex flex-col items-center">
                {/* 王者/奖牌徽章：冠军皇冠呼吸浮动，背后加放射光芒 */}
                <div className="mb-1 flex flex-col items-center relative">
                  {isChampion && (
                    <>
                      <div className="comic-rays absolute -top-4 left-1/2 -translate-x-1/2 w-24 h-16 opacity-40 pointer-events-none" />
                      <span className="crown-float text-3xl md:text-4xl relative">👑</span>
                    </>
                  )}
                  {!isChampion && <span className="text-2xl md:text-3xl">{cfg.crown}</span>}
                </div>

                {/* 人物卡：紧凑版（冻结时灰化 + 斜纹水印 + 盖章，与列表卡片口径一致） */}
                <div
                  className={`card-comic relative w-full p-2 md:p-3 transition-all hover:-translate-y-1 ${
                    hero.board === "red" ? "skin-red" : "skin-black"
                  } ${isChampion ? "ring-4 ring-marvel-energy" : ""} ${hero.frozen ? "frozen-card" : ""}`}
                >
                  <div className={hero.frozen ? "frozen-dim" : undefined}>
                    {/* 神人头像徽章：与列表卡片同一套图形语言 */}
                    <div className="flex justify-center mb-2">
                      <HeroAvatar name={hero.nickname} board={hero.board === "red" ? "red" : "black"} size={44} />
                    </div>
                    <div className="flex justify-center mb-1">
                      <span
                        className={`board-badge text-[9px] md:text-[11px] font-comic font-bold px-1.5 py-0.5 border border-black cut-corner ${
                          hero.board === "red" ? "bg-marvel-red text-white" : "bg-black text-white"
                        }`}
                      >
                        {hero.board === "red" ? t("🔥 超神榜") : t("💀 热瓜榜")}
                      </span>
                      {hero.frozen && (
                        <span className="frozen-badge ml-1 inline-block text-[9px] md:text-[11px] font-comic font-bold px-1.5 py-0.5 border-2 border-marvel-red text-marvel-red rotate-[-6deg] cut-corner">
                          ⛔ {t("已冻结")}
                        </span>
                      )}
                    </div>
                    <h3 className="font-comic text-sm md:text-lg text-marvel-blue-dark group-hover:text-marvel-red transition-colors break-all leading-tight text-center">
                      {hero.nickname}
                    </h3>
                    <div className="mt-1 flex justify-center">
                      <CreatorLine name={hero.creatorName} isAdmin={hero.creatorIsAdmin} compact banned={hero.creatorBanned} />
                    </div>
                    <div className="mt-2">
                      <VoteBar
                        likes={hero.likes}
                        dislikes={hero.dislikes}
                        myVote={hero.myVote}
                        onVote={onVote && !hero.frozen && !hero.isCreator ? (value) => onVote(hero.id, value) : undefined}
                        disabled={voteDisabledId === hero.id}
                        compact
                      />
                    </div>
                    <div className="flex items-center justify-center gap-2 text-xs font-bold mt-2">
                      <span>💬 {hero.commentCount}</span>
                      <span className="hot-badge bg-black text-white px-1.5 py-0.5">{t("热")} {hero.hot}</span>
                    </div>
                  </div>
                  {hero.frozen && (
                    <div className="frozen-card-overlay" aria-hidden="true">
                      <div className="frozen-card-watermark" />
                      <div className="frozen-card-stamp" style={{ fontSize: 15, padding: "3px 12px", borderWidth: 3 }}>
                        <span>⛔</span>
                        <span>{t("已冻结")}</span>
                      </div>
                    </div>
                  )}
                </div>

                {/* 台座：金银铜高低差 */}
                <div
                  className={`w-full ${cfg.pedestal} bg-gradient-to-b ${cfg.color} border-2 md:border-4 border-black cut-corner ${cfg.text} flex flex-col items-center justify-center shadow-[4px_4px_0_0_#111]`}
                >
                  <span className="font-comic text-3xl md:text-5xl leading-none">#{entry.rank}</span>
                  <span className="font-comic text-[9px] md:text-xs tracking-wider">{copy.dim}</span>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
      <div className="text-center text-xs text-gray-500 mt-4 font-bold">{t("— 其余神人见下方榜单 —")}</div>
    </section>
  );
}
