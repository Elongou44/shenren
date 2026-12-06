"use client";
import ArchiveDeleteDialog from "@/components/admin/ArchiveDeleteDialog";
import AdminFreezePanel from "@/components/detail/AdminFreezePanel";
import PublishReviewPanel from "@/components/detail/PublishReviewPanel";
import FrozenOverlay from "@/components/detail/FrozenOverlay";

import { useEffect, useState } from "react";
import Link from "next/link";
import VoteBar from "@/components/VoteBar";
import { useI18n } from "@/lib/i18n";
import { timeAgo, absoluteTime } from "@/lib/time";
import TagArea from "@/components/detail/TagArea";
import FixedTagArea from "@/components/detail/FixedTagArea";
import HeroPicksArea from "@/components/detail/HeroPicksArea";
import CommentSection from "@/components/detail/CommentSection";
import IntroEditor from "@/components/detail/IntroEditor";
import ReportButton from "@/components/detail/ReportButton";
import SelfRectifyPanel from "@/components/detail/SelfRectifyPanel";
import IntroHistoryPanel from "@/components/detail/IntroHistoryPanel";
import ShareCardButton from "@/components/ShareCardButton";
import type { Hero, Me } from "@/components/detail/types";

/** 神人详情页：负责数据加载与子组件编排，具体交互由各子组件自治 */
export default function HeroDetail({ heroId, backUrl = "/", initialHero = null }: { heroId: string; backUrl?: string; initialHero?: Hero | null }) {
  const { t } = useI18n();
  // 首屏用服务端渲染好的公开数据，爬虫可见；客户端随后 fetch 修正登录态字段（myVote/isOwner 等）
  const [hero, setHero] = useState<Hero | null>(initialHero);
  const [me, setMe] = useState<Me>(null);
  const [myHeroVote, setMyHeroVote] = useState(0);
  const [voting, setVoting] = useState(false); // 赞踩防连点
  const [deleting, setDeleting] = useState(false); // 删除防连点
  const [editingIntro, setEditingIntro] = useState(false); // 编辑简介弹窗
  const [showVotes, setShowVotes] = useState(false); // 管理员展开赞踩名单
  const [showDeleteModal, setShowDeleteModal] = useState(false); // 用户删除理由弹窗
  const [deleteReason, setDeleteReason] = useState(""); // 用户填写的删除理由
  const [adminDeleteOpen, setAdminDeleteOpen] = useState(false); // 管理员删除弹窗（可选归档）

  async function voteHero(value: number) {
    if (!me) return alert(t("请先登录"));
    if (hero?.frozen) return alert(t("该神人已被冻结，仅可浏览，暂不支持任何操作"));
    if (voting || !hero) return;
    setVoting(true);
    try {
      const res = await fetch(`/api/heroes/${heroId}/vote`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ value }),
      });
      const d = await res.json();
      if (d.ok) {
        setHero({ ...hero, likes: d.likes, dislikes: d.dislikes });
        setMyHeroVote(d.myVote);
      } else alert(d.error);
    } finally {
      setVoting(false);
    }
  }

  useEffect(() => {
    fetch(`/api/heroes/${heroId}`).then((r) => r.json()).then((d) => {
      setHero(d);
      setMyHeroVote(d.myVote || 0);
    });
    fetch("/api/auth/me").then((r) => r.json()).then((d) => setMe(d.user));
  }, [heroId]);

  // 审核区「跳转原文」：吐槽/回复是客户端异步加载的，hash 元素一开始可能不存在。
  // 轮询等待目标出现后滚动并短暂高亮，避免跳过去定位不到（#comment-x / #reply-x 通用）。
  useEffect(() => {
    if (!window.location.hash) return;
    const jumpToHash = () => {
      let id = window.location.hash.slice(1);
      try { id = decodeURIComponent(id); } catch { /* 原样使用 */ }
      if (!id) return false;
      const el = document.getElementById(id);
      if (!el) return false;
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.classList.add("jump-highlight");
      window.setTimeout(() => el.classList.remove("jump-highlight"), 2600);
      return true;
    };
    let tries = 0;
    const timer = window.setInterval(() => {
      tries += 1;
      if (jumpToHash() || tries >= 50) window.clearInterval(timer); // 最多等约 10 秒
    }, 200);
    const onHashChange = () => { if (jumpToHash()) window.clearInterval(timer); };
    window.addEventListener("hashchange", onHashChange);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("hashchange", onHashChange);
    };
  }, [heroId]);

  async function deleteHero() {
    if (deleting) return;
    // 整改冻结放行发布者本人删除完成整改（与后端 blockEditIfNotOwner 一致）；手动冻结仍一刀切拦截
    if (hero?.frozen && !hero.rectifyFrozen) return alert(t("该神人已被冻结，仅可浏览，暂不支持任何操作"));

    // 管理员：弹窗填理由（选填）+ 可选归档留档，无需走 7 天申请流程
    if (me?.isAdmin) {
      setAdminDeleteOpen(true);
      return;
    }

    // 普通发布者：弹窗填写删除理由（必填），再提交
    setDeleteReason("");
    setShowDeleteModal(true);
  }

  async function confirmAdminDelete(reason: string, archive: boolean) {
    if (deleting) return;
    setDeleting(true);
    try {
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "deleteHero", heroId, reason, archive }),
      });
      const d = await res.json();
      if (d.ok) {
        setAdminDeleteOpen(false);
        alert(d.archived ? t("神人已删除并转入归档区") : t("神人已删除"));
        window.location.href = backUrl;
      } else alert(d.error);
    } catch {
      alert(t("网络错误，请稍后重试"));
    } finally {
      setDeleting(false);
    }
  }

  async function confirmDelete() {
    if (deleting) return;
    const reason = deleteReason.trim();
    if (!reason) return alert(t("请填写删除理由"));
    setDeleting(true);
    try {
      const res = await fetch("/api/delete-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "hero", id: heroId, reason }),
      });
      const d = await res.json();
      if (d.ok) {
        setShowDeleteModal(false);
        alert(d.message || t("删除成功"));
        if (d.deleted) window.location.href = backUrl;
      } else alert(d.error);
    } catch {
      alert(t("网络错误，请稍后重试"));
    } finally {
      setDeleting(false);
    }
  }

  if (!hero) return <div className="text-center py-20 font-bold animate-pulse">{t("加载中...")}</div>;

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <Link href={backUrl} className="inline-block mb-6 font-bold text-marvel-blue hover:underline">
        ← {t("返回榜单")}
      </Link>

      {/* 神人信息 */}
      <div className="card-comic p-6 md:p-8 bg-gradient-to-br from-white to-yellow-50">
        {hero.frozen && <FrozenOverlay reason={hero.frozenReason ?? null} canSelfRectify={!!hero.rectifyFrozen && !!hero.isCreator} />}
        {/* 发布者自助整改复核：仅整改冻结 + 发布者本人可见 */}
        {hero.frozen && hero.rectifyFrozen && hero.isCreator && (
          <SelfRectifyPanel
            heroId={heroId}
            onUnfrozen={() =>
              setHero({ ...hero, frozen: false, frozenReason: null, frozenAt: null, rectifyFrozen: false })
            }
          />
        )}
        {/* 发布前审核面板：作者本人或管理员 + 打回/待管理员/复审中 可见
            管理员从后台日志看到「打回待改」后需能查看具体理由，故一并对 isAdmin 放开 */}
        {(hero.isCreator || me?.isAdmin) && (hero.reviewStatus === "rejected" || hero.reviewStatus === "admin" || hero.reviewStatus === "reviewing") && (
          <PublishReviewPanel
            heroId={heroId}
            status={hero.reviewStatus}
            feedback={hero.reviewFeedback ?? null}
            readonly={!hero.isCreator}
            onEditIntro={() => setEditingIntro(true)}
            onReviewed={(status: string, feedback: string | null) =>
              setHero({ ...hero, reviewStatus: status as Hero["reviewStatus"], reviewFeedback: feedback })
            }
          />
        )}
        <div className={hero.frozen ? "frozen-dim" : ""}>
        <div className="flex items-start justify-between flex-wrap gap-4">
          <div>
            <span
              className={`inline-block text-xs font-comic font-bold px-2 py-1 border-2 border-black cut-corner mb-2 ${
                hero.board === "red" ? "bg-marvel-red text-white" : "bg-black text-white"
              }`}
            >
              {hero.board === "red" ? t("🔥 超神榜 · 正能量榜样") : t("💀 热瓜榜 · 逆天整活")}
            </span>
            <h1 className="font-comic text-4xl md:text-5xl text-marvel-blue comic-title break-all">
              {hero.nickname}
            </h1>
            <div className="mt-3">
              <ShareCardButton compact
                data={{
                  id: hero.id,
                  nickname: hero.nickname,
                  board: hero.board,
                  intro: hero.intro,
                  hotComment: null,
                  likes: hero.likes,
                  dislikes: hero.dislikes,
                  hot: hero.hot,
                  netRank: hero.netRank,
                  netTotal: hero.netTotal,
                }}
              />
            </div>
          </div>
          <div className="w-full sm:w-80">
            <VoteBar
              likes={hero.likes}
              dislikes={hero.dislikes}
              myVote={myHeroVote}
              onVote={hero.frozen || hero.isCreator ? undefined : voteHero}
              disabled={voting || !!hero.frozen || !!hero.isCreator}
            />
            <p className="text-center text-xs text-gray-500 mt-1">
              {hero.frozen
                ? t("冻结期间赞踩已暂停")
                : hero.isCreator
                ? t("自己发布的内容不能赞踩")
                : myHeroVote === 1 ? t("已认同 · 再点左侧取消") : myHeroVote === -1 ? t("已反对 · 再点右侧取消") : t("左边 👍 认同上榜 · 右边 👎 反对 · 再点可取消")}
            </p>
            {/* 管理员视角：查看谁赞谁踩，普通访客无 adminVotes 数据 */}
            {me?.isAdmin && hero.adminVotes && hero.adminVotes.length > 0 && (
              <div className="mt-2 border-2 border-black bg-yellow-50 cut-corner text-xs">
                <button
                  type="button"
                  onClick={() => setShowVotes((v) => !v)}
                  className="w-full text-left px-2 py-1 font-bold text-marvel-blue-dark hover:bg-yellow-100"
                >
                  🔍 {t("查看赞踩名单")}（{hero.adminVotes.length}）{showVotes ? " ▴" : " ▾"}
                  <span className="ml-1 font-normal text-gray-500">{t("仅管理员可见")}</span>
                </button>
                {showVotes && (
                  <div className="px-2 py-1.5 border-t border-black space-y-1">
                    {hero.adminVotes.some((v) => v.value === 1) && (
                      <p className="text-green-700">
                        👍 {t("认同：")}{hero.adminVotes.filter((v) => v.value === 1).map((v) => `@${v.username}`).join("、")}
                      </p>
                    )}
                    {hero.adminVotes.some((v) => v.value === -1) && (
                      <p className="text-marvel-red">
                        👎 {t("反对：")}{hero.adminVotes.filter((v) => v.value === -1).map((v) => `@${v.username}`).join("、")}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between flex-wrap gap-2">
          <p className="text-sm text-gray-500 mt-2" title={absoluteTime(hero.createdAt)}>
            {t("上榜于")} {timeAgo(hero.createdAt, t)} · {t("热度")} {hero.hot}
            <span className="ml-3">
              {hero.creatorName ? (
                <>
                  👤 {t("发布者：")}<b className="text-marvel-blue-dark">@{hero.creatorName}</b>
                  {hero.creatorIsAdmin && (
                    <span className="ml-1 bg-marvel-red text-white border-2 border-black px-1.5 py-0.5 font-comic text-xs cut-corner">
                      {t("站长")}
                    </span>
                  )}
                </>
              ) : hero.adminCreatorName ? (
                // 管理员视角：匿名发布也显示真实发布者，加标注避免误判为明牌
                <>
                  🔍 {t("发布者：")}<b className="text-marvel-blue-dark">@{hero.adminCreatorName}</b>
                  {hero.creatorIsAdmin && (
                    <span className="ml-1 bg-marvel-red text-white border-2 border-black px-1.5 py-0.5 font-comic text-xs cut-corner">
                      {t("站长")}
                    </span>
                  )}
                  <span className="ml-1 bg-yellow-200 text-marvel-red border-2 border-black px-1.5 py-0.5 font-comic text-xs cut-corner">
                    {t("匿名发布·仅管理员可见")}
                  </span>
                </>
              ) : (
                <>{t("🕶️ 匿名发布")}</>
              )}
              {hero.creatorBanned && (
                <span className="ml-2 bg-marvel-red text-white border-2 border-black px-1.5 py-0.5 font-comic text-xs cut-corner">
                  {t("发布者已被永久陨落")}
                </span>
              )}
            </span>
          </p>
          {/* 整改冻结放行发布者本人改/删以完成整改；手动冻结仍隐藏入口（与后端 blockEditIfNotOwner 一致） */}
          {hero.isOwner && (!hero.frozen || hero.rectifyFrozen) && (
            <div className="flex gap-3 mt-2">
              {/* 简介全局隐藏时，普通编辑入口一并隐藏；打回整改仍可经审核面板编辑（填新内容，不展示旧简介） */}
              {hero.introVisible !== false && (
                <button onClick={() => setEditingIntro(true)} className="text-sm text-marvel-blue font-bold hover:underline">
                  ✏️ {t("编辑简介")}
                </button>
              )}
              <button onClick={deleteHero} className="text-sm text-gray-400 hover:text-marvel-red">
                🗑️ {t("删除此神人")}
              </button>
            </div>
          )}
        </div>

        {/* 神人简介：发布人维护，不显示发布者昵称 */}
        {hero.intro && (
          <div className="mt-4 border-l-4 border-marvel-yellow bg-yellow-50/70 px-4 py-3">
            <p className="font-comic text-sm text-marvel-red mb-1">{t("📌 神人简介")}</p>
            <p className="text-gray-800 whitespace-pre-wrap break-all leading-relaxed">{hero.intro}</p>
            {hero.introImages.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-3">
                {hero.introImages.map((url, i) => (
                  <a key={i} href={url} target="_blank" rel="noreferrer">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={url} alt={`${t("简介图片")} ${i + 1}`} loading="lazy" decoding="async" className="w-24 h-24 object-cover border-2 border-black hover:brightness-95" />
                  </a>
                ))}
              </div>
            )}
            {hero.introReplayId && (
              <p className="mt-3 text-sm">
                <span className="text-gray-500">🎞️ {t("对局录像 ID：")}</span>
                <code className="font-comic text-base text-marvel-blue tracking-wider">{hero.introReplayId}</code>
              </p>
            )}
          </div>
        )}

        {/* 内容责任声明：固定显示，不随简介有无而隐藏 */}
        <div className="mt-4 border-2 border-black bg-gray-50 cut-corner px-3 py-2.5">
          <p className="text-xs leading-relaxed text-gray-600">
            ⚖️ {t("本站为玩家交流娱乐社区，内容由发布者本人负责，请理性发言、友善交流。")}
          </p>
        </div>

        {/* 标签区三态：hidden=暂未开放 | free=自由添加 | fixed=仅点预置标签计数 */}
        <div className="mt-6 border-t-2 border-black pt-5">
          {(() => {
            // 兼容旧数据：无 tagMode 时按 tagsVisible===false 视为 hidden
            const mode = hero.tagMode ?? (hero.tagsVisible === false ? "hidden" : "free");
            if (mode === "hidden") {
              return (
                <div className="card-comic p-4 bg-gray-100 text-center font-bold text-gray-600">
                  {t("标签功能暂未开放，敬请理解。")}
                </div>
              );
            }
            if (mode === "fixed") {
              return (
                <>
                  <p className="font-comic text-xl mb-3">{t("🏷️ 大家贴的标签")}</p>
                  <p className="text-xs text-gray-500 -mt-2 mb-3">{t("点击标签计数，不可自行添加。")}</p>
                  <FixedTagArea
                    heroId={heroId}
                    presetTags={hero.presetTags ?? []}
                    me={me}
                    frozen={!!hero.frozen}
                    onUpdate={(presetTags) => setHero({ ...hero, presetTags })}
                  />
                </>
              );
            }
            return (
              <>
                <p className="font-comic text-xl mb-3">{t("🏷️ 大家贴的标签")}</p>
                <p className="text-xs text-gray-500 -mt-2 mb-3">{t("给「{name}」贴的标签").replace("{name}", hero.nickname)}</p>
                <TagArea heroId={heroId} nickname={hero.nickname} tags={hero.tags} myTagCount={hero.myTagCount ?? 0} me={me} frozen={!!hero.frozen} onUpdate={(tags) => setHero({ ...hero, tags })} />
              </>
            );
          })()}
        </div>

        {/* 常用英雄投票区 */}
        <div className="mt-6 border-t-2 border-black pt-5">
          <HeroPicksArea heroId={heroId} nickname={hero.nickname} me={me} frozen={!!hero.frozen} />
        </div>

        {/* 报告疑虑：冻结期间隐藏 */}
        {!hero.frozen && (
          <div className="mt-6 border-t-2 border-black pt-4 flex justify-end">
            <ReportButton type="hero" targetId={heroId} targetLabel={hero.nickname} />
          </div>
        )}
        </div>{/* /frozen-dim */}

        {/* 管理员冻结工具条：置于灰化与覆盖层之外，冻结后仍可编辑原因/解冻 */}
        {me?.isAdmin && (
          <AdminFreezePanel
            heroId={heroId}
            nickname={hero.nickname}
            intro={hero.intro}
            frozen={!!hero.frozen}
            frozenReason={hero.frozenReason ?? null}
            onUpdate={(frozen: boolean, reason: string | null) => setHero({ ...hero, frozen, frozenReason: reason, frozenAt: frozen ? (hero.frozenAt ?? new Date().toISOString()) : null })}
          />
        )}
        {/* 简介历史：管理员可查看每次变更/审核快照，含被打回的版本与理由 */}
        {me?.isAdmin && hero.introHistory && hero.introHistory.length > 0 && (
          <IntroHistoryPanel history={hero.introHistory} />
        )}
      </div>

      {/* 吐槽区 */}
      <div className="mt-10">
        <h2 className="font-comic text-3xl mb-6 comic-title text-marvel-red">{t("💬 神人吐槽")}</h2>
        <p className="text-sm text-gray-500 -mt-5 mb-5">{t("大家的吐槽都针对「{name}」，欢迎补充").replace("{name}", hero.nickname)}</p>
        <CommentSection heroId={heroId} nickname={hero.nickname} me={me} frozen={!!hero.frozen} />
      </div>

      {editingIntro && (
        <IntroEditor
          heroId={heroId}
          initial={{ intro: hero.intro || "", introImages: hero.introImages, introReplayId: hero.introReplayId, board: hero.board }}
          canChangeBoard={hero.reviewStatus !== "active" || !!hero.rectifyFrozen}
          onClose={() => setEditingIntro(false)}
          onSaved={(updated) => {
            setHero({ ...hero, ...updated });
            setEditingIntro(false);
          }}
        />
      )}

      {/* 删除理由弹窗（普通发布者）：理由必填，随申请/日志留存供管理员审核 */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-3 md:p-6 bg-black/50" role="dialog" aria-modal="true">
          <div className="card-comic w-full max-w-lg max-h-[88vh] overflow-y-auto">
            <div className="bg-marvel-red border-b-2 border-black px-4 py-2 flex items-center justify-between">
              <h3 className="font-comic text-lg text-white">🗑️ {t("删除此神人")}</h3>
              <button
                type="button"
                aria-label={t("关闭")}
                onClick={() => setShowDeleteModal(false)}
                className="font-comic text-sm px-2 py-0.5 border-2 border-white text-white bg-white/10 hover:bg-white/25 leading-none"
              >
                ×
              </button>
            </div>
            <div className="p-4">
              <p className="text-sm text-gray-700 mb-1">{t("确定要删除这个神人吗？")}</p>
              {(hero?.hasInteraction) && (
                <p className="text-sm text-marvel-red mb-3">{t("该神人已有互动，将提交删除申请，7天内管理员未处理会自动删除。")}</p>
              )}
              <label className="font-bold text-sm">
                {t("删除理由")} <span className="text-marvel-red">*</span> {t("（必填）")}
              </label>
              <textarea
                value={deleteReason}
                onChange={(e) => setDeleteReason(e.target.value.slice(0, 200))}
                rows={4}
                autoFocus
                placeholder={t("请说明为什么要删除该神人，将随申请告知管理员：")}
                className="w-full mt-2 px-3 py-2 border-2 border-black rounded-sm focus:outline-none focus:ring-2 focus:ring-marvel-red text-sm resize-y"
              />
              <div className="flex justify-between items-center mt-1 text-[11px] text-gray-500">
                <span>{t("理由会随删除申请提交给管理员审核")}</span>
                <span>{deleteReason.length}/200</span>
              </div>
              <div className="mt-4 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowDeleteModal(false)}
                  className="btn-comic bg-white px-4 py-1.5 text-sm"
                >
                  {t("取消")}
                </button>
                <button
                  type="button"
                  onClick={confirmDelete}
                  disabled={deleting || !deleteReason.trim()}
                  className="btn-comic bg-marvel-red text-white px-4 py-1.5 text-sm disabled:opacity-50"
                >
                  {deleting ? t("处理中...") : t("确认删除")}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <ArchiveDeleteDialog
        open={adminDeleteOpen}
        title={t("删除神人")}
        subject={hero?.nickname || ""}
        busy={deleting}
        onConfirm={confirmAdminDelete}
        onCancel={() => setAdminDeleteOpen(false)}
      />
    </div>
  );
}
