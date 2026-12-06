"use client";
import FrozenHeroCards from "@/components/feed/FrozenHeroCards";
import type { FrozenItem } from "@/lib/frozen-list";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useI18n } from "@/lib/i18n";
import Podium from "@/components/feed/Podium";
import HeroCard from "@/components/feed/HeroCard";
import HeroCardSkeleton from "@/components/feed/HeroCardSkeleton";
import type { HeroData } from "@/components/feed/types";
import type { HeroListResult } from "@/lib/hero-list";

type Notice = { content: string; enabled: boolean };
type ViewMode = "standard" | "compact";
type BoardView = "black" | "red" | "all" | "frozen";
type BoardFilter = "black" | "red" | "all";

export default function HeroFeed({
  initialList,
  initialBoard = "black",
  initialSort = "time",
  initialQ = "",
  initialFrozen = [],
}: {
  initialList: HeroListResult;
  initialBoard?: "red" | "black" | "all";
  initialSort?: "hot" | "time" | "net";
  initialQ?: string;
  initialFrozen?: FrozenItem[];
}) {
  const { t } = useI18n();
  const router = useRouter();
  // 当前视图：热瓜榜 / 超神榜 / 总榜 / 冻结公示（与切换按钮并列）
  // view 初始值由 initialBoard 派生，避免 URL 恢复到超神榜/总榜时按钮高亮仍停在热瓜榜
  const [view, setView] = useState<BoardView>(initialBoard);
  const [board, setBoard] = useState<BoardFilter>(initialBoard);
  const [sort, setSort] = useState<"hot" | "time" | "net">(initialSort);
  const [q, setQ] = useState(initialQ);
  const [searchTerm, setSearchTerm] = useState(initialQ);
  // 视图偏好从 localStorage 读取（客户端挂载后生效，避免 SSR 不一致）
  const [viewMode, setViewMode] = useState<ViewMode>("standard");
  const [items, setItems] = useState<HeroData[]>(initialList.items.map((it) => it.data));
  const [cursor, setCursor] = useState<string | null>(initialList.nextCursor);
  const [hasMore, setHasMore] = useState(initialList.hasMore);
  const [loading, setLoading] = useState(false);
  // 榜单卡片直接赞踩：防连点（登录态以接口返回为准，避免客户端异步拉取未完成时误判）
  const [voteBusyId, setVoteBusyId] = useState<string | null>(null);
  const voteBusyRef = useRef(false);
  // 切换榜单/排序/搜索时先展示骨架屏，避免"虚位以待"空状态一闪而过
  const [switching, setSwitching] = useState(false);
  const observerRef = useRef<HTMLDivElement>(null);
  // 竞态保护：每次请求自增 id，只接受最后一次请求的结果
  const requestIdRef = useRef(0);
  // 首次挂载标记：首屏用 SSR 数据，跳过首次 fetch 与首次 URL 同步
  const mountedRef = useRef(false);

  const fetchPage = useCallback(
    async (nextCursor: string | null, reset: boolean) => {
      const requestId = ++requestIdRef.current;
      if (reset) setSwitching(true);
      else setLoading(true);
      try {
        const params = new URLSearchParams({
          sort,
          board,
          limit: "12",
        });
        if (searchTerm) params.set("q", searchTerm);
        if (nextCursor) params.set("cursor", nextCursor);
        const res = await fetch(`/api/heroes?${params}`);
        const data: HeroListResult = await res.json();
        // 过期响应直接丢弃，防止覆盖用户已切换到新条件的结果
        if (requestId !== requestIdRef.current) return;
        const newItems = (data.items || []).map((it) => it.data);
        setItems((prev) => (reset ? newItems : [...prev, ...newItems]));
        setCursor(data.nextCursor);
        setHasMore(data.hasMore);
      } catch (e) {
        console.error(e);
      } finally {
        if (requestId === requestIdRef.current) {
          setLoading(false);
          setSwitching(false);
        }
      }
    },
    [sort, board, searchTerm]
  );

  // 挂载时读取视图偏好
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("sz_view_mode");
      if (saved === "compact" || saved === "standard") setViewMode(saved);
    } catch { /* localStorage 不可用时忽略 */ }
  }, []);

  // 把当前列表状态编码成首页地址，供详情页「返回榜单」与浏览器后退恢复
  const listUrl = useMemo(() => {
    const params = new URLSearchParams();
    if (board !== "black") params.set("board", board);
    if (sort !== "time") params.set("sort", sort);
    if (searchTerm.trim()) params.set("q", searchTerm.trim());
    const qs = params.toString();
    return qs ? `/?${qs}` : "/";
  }, [board, sort, searchTerm]);

  // 列表状态变化时同步到路由：用 router.replace 让 App Router 记录带参数的 URL，
  // 这样浏览器「后退」从详情页回来时，SSR 能从 searchParams 恢复原榜单。
  // 客户端数据已由 fetchPage 更新，router.replace 只改地址、不滚动。
  useEffect(() => {
    if (!mountedRef.current) return; // 首次挂载用 SSR 状态，不改路由
    if (window.location.pathname + window.location.search === listUrl) return;
    router.replace(listUrl, { scroll: false });
  }, [listUrl, router]);

  /** 榜单卡片直接赞/踩：复用详情页同一接口，成功后只更新本地计数，不立即重排避免卡片跳动 */
  async function voteHero(heroId: string, value: number) {
    if (voteBusyRef.current) return;
    voteBusyRef.current = true;
    setVoteBusyId(heroId);
    try {
      const res = await fetch(`/api/heroes/${heroId}/vote`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ value }),
      });
      if (res.status === 401) { alert(t("请先登录")); return; }
      const d = await res.json();
      if (!res.ok || !d.ok) { alert(d.error || t("操作失败")); return; }
      const likes = d.likes as number;
      const dislikes = d.dislikes as number;
      setItems((prev) => prev.map((it) => it.id === heroId ? {
        ...it,
        likes,
        dislikes,
        myVote: d.myVote ?? 0,
        net: likes - dislikes,
        hot: likes + dislikes + it.commentCount,
      } : it));
    } catch {
      alert(t("网络错误，请稍后重试"));
    } finally {
      voteBusyRef.current = false;
      setVoteBusyId(null);
    }
  }

  // 切换榜单/排序/搜索时重置（首次挂载用服务端预取数据，不触发请求）
  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }
    setItems([]);
    setCursor(null);
    setHasMore(true);
    fetchPage(null, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [board, sort, searchTerm]);

  function changeView(mode: ViewMode) {
    setViewMode(mode);
    try { window.localStorage.setItem("sz_view_mode", mode); } catch { /* 忽略 */ }
  }

  // 无限滚动
  useEffect(() => {
    const el = observerRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMore && !loading && !switching && items.length > 0) {
          fetchPage(cursor, false);
        }
      },
      { rootMargin: "300px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, loading, switching, cursor, items.length, fetchPage]);

  function doSearch(e: React.FormEvent) {
    e.preventDefault();
    setSearchTerm(q.trim());
  }

  // 当前排序的显性说明：明确告知按什么排，避免把「最新」误读成热度/净值
  const sortHint =
    sort === "hot"
      ? { main: t("当前按热度排序：越靠前越热"), sub: t("综合赞踩与互动计算，不代表发布时间先后") }
      : sort === "net"
        ? { main: t("当前按净值排序：越靠前净值越高"), sub: t("净值 = 赞同 − 反对，不代表发布时间先后") }
        : { main: t("当前按最新发布排序，越靠前越新"), sub: t("此顺序不代表热度或净值高低") };

  // 骨架屏网格（与真实卡片布局一致，避免加载完成时页面跳动）
  const skeletonGrid = (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6" aria-hidden="true">
      {Array.from({ length: 6 }).map((_, i) => (
        <HeroCardSkeleton key={i} />
      ))}
    </div>
  );

  return (
    <div>
      {/* 跑马灯公告（服务端随首屏注入，管理员可编辑内容） */}

      {/* 热瓜榜 / 超神榜 / 总榜 / 冻结公示 切换 */}
      <div className="flex justify-center gap-2 md:gap-3 mb-2 flex-wrap">
        <button
          onClick={() => { setView("black"); setBoard("black"); }}
          className={`btn-comic px-4 md:px-6 py-3 text-base md:text-lg flex items-center gap-2 ${
            view === "black" ? "bg-black text-white" : "bg-white text-black"
          }`}
        >
          {t("💀 热瓜榜")}
        </button>
        <button
          onClick={() => { setView("red"); setBoard("red"); }}
          className={`btn-comic px-4 md:px-6 py-3 text-base md:text-lg flex items-center gap-2 ${
            view === "red" ? "bg-marvel-red text-white" : "bg-white text-black"
          }`}
        >
          {t("🔥 超神榜")}
        </button>
        <button
          onClick={() => { setView("all"); setBoard("all"); }}
          className={`btn-comic px-4 md:px-6 py-3 text-base md:text-lg flex items-center gap-2 ${
            view === "all" ? "bg-marvel-blue text-white" : "bg-white text-black"
          }`}
        >
          🏆 {t("总榜")}
        </button>
        <button
          onClick={() => setView("frozen")}
          className={`btn-comic px-4 md:px-6 py-3 text-base md:text-lg flex items-center gap-1.5 ${
            view === "frozen" ? "bg-marvel-red text-white" : "bg-white text-black"
          }`}
        >
          ❄ {t("冻结公示")}
          {initialFrozen.length > 0 && (
            <span className={`text-xs px-1.5 py-0.5 cut-corner ${view === "frozen" ? "bg-white text-marvel-red" : "bg-marvel-red text-white"}`}>
              {initialFrozen.length}
            </span>
          )}
        </button>
      </div>

      {/* 视图说明：赞踩语义 / 冻结公示说明 */}
      <div className="text-center text-xs md:text-sm text-gray-600 font-bold mb-5 space-y-1">
        <p>
          {view === "frozen"
            ? t("以下神人暂时从榜单移除并暂停互动，数据保留、整改达标或解冻后自动回榜")
            : board === "all"
              ? t("总榜：🔥 超神榜与 💀 热瓜榜神人合并展示，按下方所选顺序排列；卡片角标标明所属榜单")
              : board === "black"
                ? t("热瓜榜：👍 认同 TA 够逆天 · 👎 反对（觉得不算）")
                : t("超神榜：👍 认同 TA 够正能量 · 👎 反对（觉得不配）")}
        </p>
        {view !== "frozen" && board === "black" && (
          <p className="text-marvel-red">{t("热瓜榜不是贬义的代名词，而是逆天整活太神")}</p>
        )}
      </div>

      {/* 控制区（冻结公示无排序/搜索） */}
      {view !== "frozen" && <div className="flex flex-col md:flex-row gap-4 mb-8 items-stretch md:items-center justify-between">
        <div className="flex flex-wrap gap-2 items-center">
          {(
            [
              ["hot", t("🔥 热度")],
              ["time", t("🕐 最新")],
              ["net", t("⚖️ 净值")],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setSort(key)}
              className={`btn-comic px-4 py-2 text-sm ${
                sort === key ? "bg-marvel-yellow text-black" : "bg-white text-black"
              }`}
            >
              {label}
            </button>
          ))}
          {/* 视图切换：标准 / 紧凑（数量多时一行看更多） */}
          <span className="mx-1 h-6 w-px bg-black/30" aria-hidden="true" />
          <button
            onClick={() => changeView("standard")}
            title={t("标准视图")}
            aria-label={t("标准视图")}
            className={`btn-comic px-3 py-2 text-sm ${viewMode === "standard" ? "bg-marvel-blue text-white" : "bg-white text-black"}`}
          >
            ▦ {t("标准视图")}
          </button>
          <button
            onClick={() => changeView("compact")}
            title={t("紧凑视图")}
            aria-label={t("紧凑视图")}
            className={`btn-comic px-3 py-2 text-sm ${viewMode === "compact" ? "bg-marvel-blue text-white" : "bg-white text-black"}`}
          >
            ▤ {t("紧凑视图")}
          </button>
        </div>
        <form onSubmit={doSearch} className="flex gap-2">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t("搜索神人昵称...")}
            className="flex-1 md:w-64 px-4 py-2 border-2 border-black rounded-sm focus:outline-none focus:ring-2 focus:ring-marvel-red"
          />
          <button type="submit" className="btn-comic bg-marvel-blue text-white px-4 py-2">
            {t("搜索")}
          </button>
        </form>
      </div>}
      {/* 当前排序显性说明：独立成行居中，切换排序时同步变化，明确「最新/热度/净值」口径 */}
      {view !== "frozen" && (
        <div className="w-full text-center text-xs md:text-sm font-bold text-black bg-marvel-yellow border-2 border-black cut-corner px-3 py-2 mb-6">
          📌 {sortHint.main}
          <span className="block text-black/70 font-normal mt-0.5">{sortHint.sub}</span>
        </div>
      )}

      {/* 冻结公示视图 */}
      {view === "frozen" ? (
        <FrozenHeroCards items={initialFrozen} />
      ) : (
      /* 列表：切换中优先显示骨架屏，避免空状态闪烁 */
      switching ? (
        skeletonGrid
      ) : items.length === 0 ? (
        searchTerm ? (
          <div className="card-comic p-10 text-center">
            <div className="text-6xl mb-3">🔍</div>
            <p className="font-comic text-2xl mb-2">{t("没有找到匹配的神人")}</p>
            <p className="text-gray-600 mb-4">{t("换个关键词试试，或看看全站榜单")}</p>
            <button
              onClick={() => { setQ(""); setSearchTerm(""); }}
              className="btn-comic inline-block bg-white px-6 py-2"
            >
              {t("清除搜索")}
            </button>
          </div>
        ) : (
          <div className="card-comic p-10 text-center relative overflow-hidden">
            <div className="comic-rays absolute inset-0 opacity-20 pointer-events-none" />
            <div className="relative">
              <div className="flex justify-center gap-3 mb-4">
                {["🥇", "🥈", "🥉"].map((m, i) => (
                  <div
                    key={m}
                    className="w-16 h-16 md:w-20 md:h-20 border-4 border-dashed border-black/30 bg-white/60 flex items-center justify-center text-2xl md:text-3xl grayscale opacity-50"
                    style={{ transform: `translateY(${i === 0 ? -8 : i === 1 ? 0 : 8}px)` }}
                  >
                    {m}
                  </div>
                ))}
              </div>
              <p className="font-comic text-3xl text-marvel-red comic-title mb-2">{t("虚位以待")}</p>
              <p className="text-gray-700 mb-5 font-bold">
                {board === "all"
                  ? t("榜单还空着，来上架第一位神人吧！")
                  : board === "red"
                    ? t("超神榜还空着，来上架第一位正能量神人！")
                    : t("热瓜榜空空如也，第一个逆天神人的位置正在等你！")}
              </p>
              <Link href={`/create?board=${board === "all" ? "black" : board}`} className="btn-comic inline-block bg-marvel-yellow text-black px-6 py-3 text-lg">
                ⚡ {t("发布第一位神人")}
              </Link>
            </div>
          </div>
        )
      ) : (() => {
          // 前三名抽出来做领奖台（保持简洁），其余神人显示在网格卡片里
          const ranked = items.map((data, i) => ({ data, rank: i + 1 }));
          const podium = ranked.slice(0, 3);
          const showPodium = podium.length >= 3; // 只有满 3 个才启用领奖台
          // 领奖台未启用时，全部神人（含前 1-2 名）都要显示在网格里，否则会漏掉
          const rest = showPodium ? ranked.slice(3) : ranked;
          return (
            <>
              {showPodium && <Podium heroes={podium} onVote={voteHero} voteDisabledId={voteBusyId} backUrl={listUrl} sort={sort} />}
              {rest.length > 0 && (
                <div className={`grid gap-4 md:gap-6 ${
                  viewMode === "compact"
                    ? "grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5"
                    : "grid-cols-1 md:grid-cols-2 lg:grid-cols-3"
                }`}>
                  {rest.map(({ data, rank }, i) => (
                    // 入场动画延迟封顶 300ms，避免加载更多后靠后卡片延迟近 1 秒才出现
                    <HeroCard
                      key={`h-${data.id}`}
                      hero={data}
                      rank={rank}
                      compact={viewMode === "compact"}
                      delay={Math.min(i, 6) * 50}
                      onVote={!data.frozen && !data.isCreator ? (value) => voteHero(data.id, value) : undefined}
                      voteDisabled={voteBusyId === data.id}
                      backUrl={listUrl}
                    />
                  ))}
                </div>
              )}
            </>
          );
        })()
      )}

      {/* 加载更多：骨架提示 + 滚动触发器（冻结公示无分页） */}
      {view !== "frozen" && (
        <div ref={observerRef} className="h-10 mt-6 flex items-center justify-center">
          {loading && <span className="font-bold animate-pulse">{t("加载更多...")}</span>}
          {!hasMore && items.length > 0 && <span className="text-gray-500 text-sm">{t("— 到底了 —")}</span>}
        </div>
      )}
    </div>
  );
}
