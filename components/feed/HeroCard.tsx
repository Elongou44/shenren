"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import VoteBar from "@/components/VoteBar";
import { useI18n } from "@/lib/i18n";
import CreatorLine from "./CreatorLine";
import HeroAvatar from "./HeroAvatar";
import type { HeroData } from "./types";

/** 排名军牌：金银铜分级配色 + 冠军冠饰，第4名起为通用铁灰 */
function RankMedal({ rank }: { rank: number }) {
  const { t } = useI18n();
  const tier = rank === 1 ? "gold" : rank === 2 ? "silver" : rank === 3 ? "bronze" : "normal";
  return (
    <span className="rank-medal-wrap">
      {rank === 1 && <span className="rank-medal__crown" aria-hidden="true" />}
      <span className={`rank-medal rank-medal--${tier} font-comic text-sm`} aria-label={`${t("第")} ${rank} ${t("名")}`}>
        <span className="rank-medal__num">#{rank}</span>
      </span>
    </span>
  );
}

export default function HeroCard({
  hero,
  rank,
  delay = 0,
  compact = false,
  onVote,
  voteDisabled = false,
  backUrl = "/",
}: {
  hero: HeroData;
  rank: number;
  delay?: number;
  compact?: boolean;
  onVote?: (value: number) => void;
  voteDisabled?: boolean;
  backUrl?: string;
}) {
  const { t } = useI18n();
  const router = useRouter();
  // 详情链接附带来源列表地址，供「返回榜单」恢复热瓜榜和超神榜/排序/搜索
  const detailHref = `/heroes/${hero.id}?from=${encodeURIComponent(backUrl)}`;
  const skinClass = hero.board === "red" ? "skin-red" : "skin-black";
  return (
    <Link
      href={detailHref}
      className="block group rise-in"
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className={`card-comic card-hero energy-sweep ${compact ? "compact-card p-3" : "p-5"} h-full hover:-translate-y-1 hover:shadow-[8px_8px_0_0_#111] transition-all ${skinClass} ${hero.frozen ? "frozen-card" : ""}`}>
        {/* 整条能量线：黄→红渐变 */}
        <div className="energy-topline" />
        {/* 超大排名数字水印：作为卡片背景图形，强化视觉重量与层次（不阻挡点击） */}
        <span className="card-rank-watermark" aria-hidden="true">#{rank}</span>
        {/* 黄黑警示胶带贴纸：斜贴在左上角，增加街头漫画感 */}
        <span className="card-tape" aria-hidden="true" />
        {/* 紧凑视图：只保留头像/昵称/榜单/净值/赞踩条，去掉吐槽与标签，一行可放更多张 */}
        {compact ? (
          <div className={hero.frozen ? "frozen-dim" : undefined}>
            <div className="flex items-center gap-2">
              <HeroAvatar name={hero.nickname} board={hero.board === "red" ? "red" : "black"} size={36} />
              <div className="flex-1 min-w-0">
                <span className={`board-badge inline-block text-[9px] font-comic font-bold px-1.5 py-0.5 border-2 border-black cut-corner whitespace-nowrap shrink-0 ${
                  hero.board === "red" ? "bg-marvel-red text-white" : "bg-black text-white"
                }`}>
                  {hero.board === "red" ? "🔥" : "💀"}
                </span>
                <h3 title={hero.nickname} className="font-comic text-base leading-tight truncate group-hover:text-marvel-red transition-colors">
                  {hero.nickname}
                </h3>
              </div>
              <span className="compact-rank font-comic text-xs shrink-0">#{rank}</span>
            </div>
            <div className="mt-2">
              <VoteBar
                likes={hero.likes}
                dislikes={hero.dislikes}
                myVote={hero.myVote}
                onVote={onVote}
                disabled={voteDisabled}
                compact
              />
            </div>
            <div className="flex items-center gap-2 text-[11px] font-bold mt-1.5">
              <span className={hero.net >= 0 ? "text-marvel-red" : "text-marvel-blue"}>
                {hero.net >= 0 ? "+" : ""}{hero.net}
              </span>
              {hero.commentsVisible !== false && <span>💬 {hero.commentCount}</span>}
              <span className="hot-badge ml-auto bg-black text-white px-1.5 py-0.5">{t("热")} {hero.hot}</span>
            </div>
          </div>
        ) : (
        /* 标准视图：完整卡片 */
        <div className={hero.frozen ? "frozen-dim" : undefined}>
        <div className="flex items-start gap-3 mb-3">
          {/* 神人头像徽章：按昵称生成的漫画脸，每张卡一个独特图形 */}
          <HeroAvatar name={hero.nickname} board={hero.board === "red" ? "red" : "black"} size={56} />
          <div className="flex-1 min-w-0">
            <span
              className={`board-badge inline-block text-[11px] font-comic font-bold px-2 py-0.5 border-2 border-black cut-corner mb-1 ${
                hero.board === "red" ? "bg-marvel-red text-white" : "bg-black text-white"
              }`}
            >
              {hero.board === "red" ? t("🔥 超神榜") : t("💀 热瓜榜")}
            </span>
            {hero.frozen && (
              <span className="frozen-badge ml-1 inline-block text-[11px] font-comic font-bold px-2 py-0.5 border-2 border-marvel-red text-marvel-red rotate-[-6deg] cut-corner">
                ⛔ {t("已冻结")}
              </span>
            )}
            <h3 className="font-comic text-2xl text-marvel-blue-dark group-hover:text-marvel-red transition-colors break-all">
              {hero.nickname}
            </h3>
            <div className="mt-1">
              <CreatorLine name={hero.creatorName} isAdmin={hero.creatorIsAdmin} banned={hero.creatorBanned} />
            </div>
          </div>
          <RankMedal rank={rank} />
        </div>

        {/* 热门吐槽：赞数最多的一条，点击跳详情（锚点定位到该评论）。
            标签已不在卡片展示（仅在详情页 TagArea 可见）。
            注意：外层整卡已是 <a>，此处不可再嵌 <Link>/<a>（HTML 禁止 a 嵌套 a，会触发 hydration 错误），
            改用 div + router 跳转，并阻止冒泡避免与外层整卡跳转叠加 */}
        {hero.hotComment ? (
          <div
            role="link"
            tabIndex={0}
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); router.push(`${detailHref}#comment-${hero.hotComment!.id}`); }}
            onKeyDown={(e) => { if (e.key === "Enter") { e.stopPropagation(); router.push(`${detailHref}#comment-${hero.hotComment!.id}`); } }}
            className="block mb-3 group/comment cursor-pointer"
          >
            <div className="speech-bubble relative bg-white border-2 border-black border-l-4 border-l-marvel-blue px-3 py-2 transition-colors">
              <p className="text-[15px] text-gray-900 font-medium line-clamp-2 leading-relaxed">
                “{hero.hotComment.content}”
              </p>
              <div className="flex items-center gap-3 mt-1.5 text-[13px] font-bold">
                <span className="text-marvel-red">👍 {hero.hotComment.likes}</span>
                {hero.hotComment.dislikes > 0 && <span className="text-marvel-blue">👎 {hero.hotComment.dislikes}</span>}
                <span className="ml-auto text-marvel-blue group-hover/comment:underline">{t("热门吐槽 →")}</span>
              </div>
            </div>
          </div>
        ) : hero.intro ? (
          /* 无吐槽时展示神人简介，限 3 行保留吸引力，点击由外层整卡 Link 处理跳详情 */
          <div className="block mb-3 group/intro">
            <div className="relative bg-white border-2 border-black border-l-4 border-l-marvel-yellow px-3 py-2 transition-colors group-hover/intro:bg-marvel-yellow/10">
              <p className="text-[15px] text-gray-900 font-medium line-clamp-3 leading-relaxed">
                📌 {hero.intro}
              </p>
              <div className="flex items-center gap-3 mt-1.5 text-[13px] font-bold">
                <span className="text-marvel-red">{t("神人简介")}</span>
                <span className="ml-auto text-marvel-blue group-hover/intro:underline">{t("查看详情 →")}</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="mb-3 text-[13px] text-gray-600 font-bold border-l-4 border-gray-300 pl-3 py-1">
            {hero.commentsVisible === false
              ? t("吐槽区暂未开放")
              : hero.commentCount > 0 ? t("暂无热门吐槽") : t("还没有吐槽，来看看怎么回事")}
          </div>
        )}

        {/* 对抗式赞踩条 + 数据条 */}
        <div className="border-t-2 border-black pt-3">
          <VoteBar
            likes={hero.likes}
            dislikes={hero.dislikes}
            myVote={hero.myVote}
            onVote={onVote}
            disabled={voteDisabled}
            compact
          />
          <div className="flex items-center gap-4 text-sm font-bold mt-2">
            {hero.commentsVisible !== false && <span>💬 {hero.commentCount}</span>}
            <span className="hot-badge ml-auto bg-black text-white px-2 py-0.5">{t("热")} {hero.hot}</span>
          </div>
        </div>
        </div>
        )}

        {/* 冻结覆盖层：斜纹水印 + 中央盖章，覆盖整张卡片，pointer-events:none 不阻挡点击浏览 */}
        {hero.frozen && (
          <div className="frozen-card-overlay" aria-hidden="true">
            <div className="frozen-card-watermark" />
            <div className="frozen-card-stamp">
              <span>⛔</span>
              <span>{t("已冻结")}</span>
            </div>
          </div>
        )}
      </div>
    </Link>
  );
}
