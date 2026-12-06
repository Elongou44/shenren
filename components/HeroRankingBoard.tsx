"use client";

import { useEffect, useMemo, useState } from "react";
import { useI18n } from "@/lib/i18n";
import HeroRankingComments from "@/components/HeroRankingComments";
import HeroAvatar from "@/components/HeroAvatar";
import { heroKeyToRosterId } from "@/lib/hero-avatars";
import { HERO_BY_ID, ROLE_META } from "@/lib/heroes-roster";
import type { HeroRole } from "@/lib/heroes-roster";

type Board = "winrate" | "ban";

type HeroRow = {
  hero_id: number;
  name: string;
  short_name: string;
  tier?: string;
  rank: number;
  winrate: number;
  pick_rate: number;
  matches: number;
  ban_rate?: number;
  bans?: number;
  commentCount: number;
};

type Me = { id: string; isAdmin: boolean; username?: string } | null;
type Matrix = {
  cells: Record<string, Record<string, [number, number, number, number]>>;
  slots: Record<string, number>;
  banMatches: Record<string, number>;
};
type RankGroup = { value: string; ranks: string[] };
type RankData = {
  ok: boolean;
  heroes: HeroRow[];
  banHeroes: HeroRow[];
  totalMatches: number;
  banMatches: number;
  season: string;
  rawSeason?: number | string | null;
  generatedAt: string;
  banGeneratedAt: string;
  stale: boolean;
  banStale: boolean;
  matrix: Matrix;
  rankGroups: RankGroup[];
  banRanks: string[];
  attribution: { name: string; url: string };
};

type GameMode = "competitive" | "quickplay";
type SortKey = "rank" | "winrate" | "pick_rate" | "matches" | "comments" | "ban_rate" | "bans";

const WINRATE_SORTS: SortKey[] = ["winrate", "pick_rate", "matches", "comments"];
const BAN_SORTS: SortKey[] = ["ban_rate", "bans", "comments"];

/** 社区 Tier 配色：S 红 / A 橙 / B 蓝 / C 灰绿 / D 灰（实色，明暗通用） */
const TIER_COLOR: Record<string, string> = {
  S: "#e62429",
  A: "#ea580c",
  B: "#1d4ed8",
  C: "#4d7c0f",
  D: "#6b7280",
};

/** 段位下拉：value → 中文标签 key（英文模式由 t 翻译） */
const RANK_LABELS: Record<string, string> = {
  all: "所有段位",
  bronze: "青铜",
  silver: "白银",
  gold: "黄金",
  platinum: "铂金",
  "bronze-platinum": "青铜至铂金",
  diamond: "钻石",
  "diamond-plus": "钻石及以上",
  grandmaster: "大师",
  "grandmaster-plus": "大师及以上",
  celestial: "天穹",
  "celestial-plus": "天穹及以上",
  "eternity-plus": "永恒及以上",
};

/** 榜单英雄行 → 本站 roster（拿国服译名/简称/主题色），用于中文化与头像兜底 */
function rosterOf(h: HeroRow) {
  return HERO_BY_ID.get(heroKeyToRosterId(h.short_name));
}

/**
 * 按模式 + 段位从矩阵实时汇总，口径与官网逐行对齐：
 *  胜率   = Σwr_wins / Σwr_matches
 *  登场率 = Σmatches / (Σslots / 6)
 *  Ban率  = Σbans(仅黄金以上段位) / (ΣbanMatches × 2)
 */
function rebuildFromMatrix(
  base: HeroRow[],
  matrix: Matrix,
  ranks: string[],
  banRanks: string[]
): { heroes: HeroRow[]; banHeroes: HeroRow[] } {
  const banSet = new Set(banRanks);
  const counted = ranks;
  const banCounted = ranks.filter((r) => banSet.has(r));
  const slotsDenom = counted.reduce((s, r) => s + (matrix.slots[r] || 0), 0);
  const banDenom = banCounted.reduce((s, r) => s + (matrix.banMatches[r] || 0), 0) * 2;

  const metaByKey = new Map(base.map((h) => [h.short_name, h]));
  const heroes: HeroRow[] = [];
  const banHeroes: HeroRow[] = [];

  for (const [key, byRank] of Object.entries(matrix.cells)) {
    const meta = metaByKey.get(key);
    if (!meta) continue;
    let m = 0, wm = 0, ww = 0, bans = 0;
    for (const r of counted) {
      const c = byRank[r];
      if (!c) continue;
      m += c[0]; wm += c[1]; ww += c[2];
      if (banSet.has(r)) bans += c[3];
    }
    if (m <= 0) continue;
    const winrate = wm > 0 ? ww / wm : 0;
    const pickRate = slotsDenom > 0 ? m / slotsDenom : 0;
    const banRate = banDenom > 0 ? bans / banDenom : 0;
    const common = { ...meta, winrate, pick_rate: pickRate, matches: m };
    heroes.push({ ...common, rank: 0 });
    banHeroes.push({ ...common, rank: 0, ban_rate: banRate, bans });
  }

  heroes.sort((a, b) => b.winrate - a.winrate || b.matches - a.matches);
  heroes.forEach((h, i) => { h.rank = i + 1; });
  banHeroes.sort((a, b) => (b.ban_rate ?? 0) - (a.ban_rate ?? 0) || (b.bans ?? 0) - (a.bans ?? 0));
  banHeroes.forEach((h, i) => { h.rank = i + 1; });
  return { heroes, banHeroes };
}

/** 数值进度条：贴在数值下方，宽度随比例，颜色由 --bar 控制 */
function StatBar({ pct, color }: { pct: number; color: string }) {
  const w = Math.max(0, Math.min(100, pct));
  return (
    <span
      className="hr-bar"
      aria-hidden="true"
      style={{ ["--bar" as string]: color, ["--pct" as string]: `${w}%` } as React.CSSProperties}
    >
      <i />
    </span>
  );
}

/** 社区 Tier 徽章 */
function TierBadge({ tier }: { tier?: string }) {
  if (!tier) return <span className="hr-tier hr-tier--none">—</span>;
  return (
    <span className={`hr-tier hr-tier--${tier}`} style={{ backgroundColor: TIER_COLOR[tier] || "#6b7280" }}>
      {tier}
    </span>
  );
}

export default function HeroRankingBoard() {
  const { t, lang } = useI18n();
  const [data, setData] = useState<RankData | null>(null);
  const [error, setError] = useState("");
  const [me, setMe] = useState<Me>(null);
  const [board, setBoard] = useState<Board>("winrate");
  const [mode, setMode] = useState<GameMode>("competitive");
  const [rank, setRank] = useState("all");
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<HeroRole | "all">("all");
  const [sort, setSort] = useState<SortKey>("winrate");
  const [expanded, setExpanded] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/hero-ranking")
      .then((r) => r.json())
      .then((d) => {
        if (d.ok) setData(d as RankData);
        else setError(d.error || t("加载失败，请稍后再试"));
      })
      .catch(() => setError(t("加载失败，请稍后再试")));
    fetch("/api/auth/me").then((r) => r.json()).then((d) => setMe(d.user || null)).catch(() => {});
  }, [t]);

  const currentRanks = useMemo(() => {
    if (!data) return [] as string[];
    if (mode === "quickplay") return ["0"];
    return data.rankGroups.find((g) => g.value === rank)?.ranks ?? data.rankGroups[0]?.ranks ?? [];
  }, [data, mode, rank]);

  const banHasData = useMemo(() => {
    if (!data) return false;
    return currentRanks.some((r) => data.banRanks.includes(r));
  }, [data, currentRanks]);

  const isDefaultView = mode === "competitive" && rank === "all";

  const view = useMemo(() => {
    if (!data) return { heroes: [] as HeroRow[], banHeroes: [] as HeroRow[] };
    if (isDefaultView) return { heroes: data.heroes, banHeroes: data.banHeroes };
    return rebuildFromMatrix(data.heroes, data.matrix, currentRanks, data.banRanks);
  }, [data, isDefaultView, currentRanks]);

  const banAvailable = !!data && data.banHeroes.length > 0 && banHasData;

  useEffect(() => {
    if (board === "ban" && !banHasData) setBoard("winrate");
  }, [board, banHasData]);

  function switchMode(next: GameMode) {
    if (next === mode) return;
    setMode(next);
    setExpanded(null);
  }

  function switchBoard(next: Board) {
    if (next === board) return;
    setBoard(next);
    setSort(next === "ban" ? "ban_rate" : "winrate");
    setExpanded(null);
    setQuery("");
  }

  const sortOptions: { key: SortKey; label: string }[] = useMemo(() => {
    const keys = board === "ban" ? BAN_SORTS : WINRATE_SORTS;
    const labels: Record<string, string> = {
      winrate: t("胜率"),
      pick_rate: t("登场率"),
      matches: t("场次"),
      comments: t("吐槽数"),
      ban_rate: t("Ban率"),
      bans: t("Ban次数"),
    };
    return keys.map((key) => ({ key, label: labels[key] }));
  }, [board, t]);

  const roleFilters: { key: HeroRole | "all"; label: string; color?: string }[] = [
    { key: "all", label: t("全部") },
    ...(["vanguard", "duelist", "strategist"] as HeroRole[]).map((r) => ({
      key: r,
      label: t(ROLE_META[r].label),
      color: ROLE_META[r].color,
    })),
  ];

  const heroes = useMemo(() => {
    if (!data) return [];
    const source = board === "ban" ? view.banHeroes : view.heroes;
    const q = query.trim().toLowerCase();
    let list = source.filter((h) => {
      const r = rosterOf(h);
      if (roleFilter !== "all" && r?.role !== roleFilter) return false;
      if (!q) return true;
      return h.name.toLowerCase().includes(q)
        || (r?.name || "").includes(q)
        || (r?.short || "").includes(q);
    });
    list = [...list].sort((a, b) => {
      switch (sort) {
        case "winrate": return b.winrate - a.winrate;
        case "pick_rate": return b.pick_rate - a.pick_rate;
        case "matches": return b.matches - a.matches;
        case "comments": return b.commentCount - a.commentCount;
        case "ban_rate": return (b.ban_rate ?? 0) - (a.ban_rate ?? 0);
        case "bans": return (b.bans ?? 0) - (a.bans ?? 0);
        default: return a.rank - b.rank;
      }
    });
    return list;
  }, [data, view, query, sort, board, roleFilter]);

  const isBan = board === "ban";

  return (
    <div className="hr-page max-w-7xl mx-auto px-4 py-6">
      {/* ===== 标题区：赛季徽章与标题同排，紧凑 ===== */}
      <header className="hr-header">
        <div className="hr-titleline">
          <span className="hr-season">★ {t("赛季")} {data?.season ?? "—"}</span>
          <h1 className="hr-title">{t("英雄排行榜")}</h1>
        </div>
        <p className="hr-subtitle">
          {isBan
            ? t("Ban率基于近期禁选阶段对局统计 · 每个英雄都能吐槽")
            : t("基于近期排位对局统计，每日更新 · 每个英雄都能吐槽")}
        </p>
      </header>

      {error && (
        <div className="border-2 border-black bg-yellow-50 cut-corner p-6 text-center text-marvel-red font-bold">
          {error}
        </div>
      )}

      {!error && !data && (
        <div className="text-center py-16 font-bold animate-pulse text-gray-500">{t("加载中...")}</div>
      )}

      {data && (
        <>
          {/* ===== 统一工具栏：两行搞定全部筛选 ===== */}
          <div className="hr-toolbar">
            {/* 第一行：数据源维度 —— 榜单 / 模式 / 段位 / 计数 */}
            <div className="hr-toolbar-row">
              <div className="hr-tabs" role="group" aria-label={t("榜单")}>
                <button
                  type="button"
                  aria-pressed={!isBan}
                  onClick={() => switchBoard("winrate")}
                  className={`hr-tab ${!isBan ? "hr-tab--active" : ""}`}
                >
                  {t("胜率榜")}
                </button>
                {banAvailable && (
                  <button
                    type="button"
                    aria-pressed={isBan}
                    onClick={() => switchBoard("ban")}
                    className={`hr-tab ${isBan ? "hr-tab--active" : ""}`}
                  >
                    {t("Ban率榜")}
                  </button>
                )}
              </div>

              <div className="hr-seg" role="group" aria-label={t("游戏模式")}>
                <button
                  type="button"
                  aria-pressed={mode === "competitive"}
                  onClick={() => switchMode("competitive")}
                  className={`hr-seg-btn ${mode === "competitive" ? "hr-seg-btn--active" : ""}`}
                >
                  {t("竞技")}
                </button>
                <button
                  type="button"
                  aria-pressed={mode === "quickplay"}
                  onClick={() => switchMode("quickplay")}
                  className={`hr-seg-btn ${mode === "quickplay" ? "hr-seg-btn--active" : ""}`}
                >
                  {t("快速游玩")}
                </button>
              </div>

              <select
                aria-label={t("段位")}
                value={mode === "quickplay" ? "all" : rank}
                disabled={mode === "quickplay"}
                onChange={(e) => { setRank(e.target.value); setExpanded(null); }}
                className="hr-select"
              >
                {(mode === "quickplay"
                  ? [{ value: "all" }]
                  : data.rankGroups.map((g) => ({ value: g.value }))
                ).map((g) => (
                  <option key={g.value} value={g.value}>
                    {t(RANK_LABELS[g.value] || g.value)}
                  </option>
                ))}
              </select>

              <span className="hr-count">
                {t("共")} {heroes.length} {t("位英雄")}{(isBan ? data.banStale : data.stale) ? ` · ${t("数据暂未刷新")}` : ""}
              </span>
            </div>

            {!banHasData && (
              <div className="hr-notice">{t("Ban率数据从黄金及以上段位开始统计")}</div>
            )}

            {/* 第二行：视图维度 —— 搜索 / 排序 / 角色 */}
            <div className="hr-toolbar-row hr-toolbar-row--filters">
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("搜索英雄名…")}
                className="hr-search"
                aria-label={t("搜索英雄名")}
              />

              <div className="hr-sorts" role="group" aria-label={t("排序方式")}>
                {sortOptions.map((o) => (
                  <button
                    key={o.key}
                    type="button"
                    aria-pressed={sort === o.key}
                    onClick={() => setSort(o.key)}
                    className={`hr-chip ${sort === o.key ? "hr-chip--active" : ""}`}
                  >
                    {o.label}
                  </button>
                ))}
              </div>

              <div className="hr-roles" role="group" aria-label={t("按角色定位筛选")}>
                <span className="hr-roles-label">{t("角色定位")}</span>
                {roleFilters.map((f) => {
                  const active = roleFilter === f.key;
                  return (
                    <button
                      key={f.key}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setRoleFilter(f.key)}
                      className={`hr-role ${active ? "hr-role--active" : ""}`}
                      style={active ? { backgroundColor: f.color ?? "#1D4ED8", color: "#fff" } : undefined}
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* ===== 粘性表头 ===== */}
          <div className="hr-thead" aria-hidden="true">
            <span className="hr-th-rank">#</span>
            <span className="hr-th-hero">{t("英雄")}</span>
            <span className="hr-th-tier">{t("层级")}</span>
            {isBan ? (
              <>
                <span className="hr-th-num">{t("Ban率")}</span>
                <span className="hr-th-num">{t("胜率")}</span>
                <span className="hr-th-num">{t("Ban次数")}</span>
              </>
            ) : (
              <>
                <span className="hr-th-num">{t("胜率")}</span>
                <span className="hr-th-num">{t("登场率")}</span>
                <span className="hr-th-num">{t("场次")}</span>
              </>
            )}
            <span className="hr-th-num">{t("吐槽")}</span>
          </div>

          {/* ===== 榜单行 ===== */}
          <div className="hr-rows">
            {heroes.map((h) => {
              const isOpen = expanded === h.short_name;
              const avatarId = heroKeyToRosterId(h.short_name);
              const roster = rosterOf(h);
              const displayName = roster ? t(roster.name) : h.name;
              const fallbackShort = lang === "zh" && roster ? roster.short : h.name.split(/\s+/).map(w => w[0]).join("").slice(0, 2).toUpperCase();
              const fallbackColor = roster?.color || "#1F2937";
              const medalTier = h.rank === 1 ? "gold" : h.rank === 2 ? "silver" : h.rank === 3 ? "bronze" : "";
              const wrPct = h.winrate * 100;
              const pickPct = h.pick_rate * 100;
              const banPct = (h.ban_rate ?? 0) * 100;
              return (
                <div key={`${board}-${h.short_name}`} className={`hr-row ${medalTier ? `hr-row--${medalTier}` : ""} ${isOpen ? "hr-row--open" : ""}`}>
                  <button
                    onClick={() => setExpanded(isOpen ? null : h.short_name)}
                    className="hr-row-btn"
                    aria-expanded={isOpen}
                  >
                    {/* 桌面网格 */}
                    <span className="hr-grid hidden md:grid">
                      <span className="hr-cell-rank">
                        <span className={`hr-rank hr-rank--${medalTier || "normal"} font-comic`} aria-label={`${t("第")} ${h.rank} ${t("名")}`}>
                          {h.rank}
                        </span>
                      </span>
                      <span className="hr-cell-hero">
                        <HeroAvatar id={avatarId} name={displayName} short={fallbackShort} color={fallbackColor} size={30} className="hr-avatar" />
                        <span className="hr-hero-name">{displayName}</span>
                      </span>
                      <span className="hr-cell-tier"><TierBadge tier={h.tier} /></span>
                      <span className="hr-cell-stat hr-cell-stat--main">
                        <span className={`hr-stat-value ${isBan ? "hr-stat-value--red" : "hr-stat-value--green"}`}>
                          {(isBan ? banPct : wrPct).toFixed(2)}%
                        </span>
                        <StatBar pct={isBan ? banPct : wrPct} color="var(--hr-red)" />
                      </span>
                      <span className="hr-cell-stat">
                        <span className="hr-stat-value">{(isBan ? wrPct : pickPct).toFixed(2)}%</span>
                        <StatBar pct={isBan ? wrPct : pickPct} color="var(--hr-blue)" />
                      </span>
                      <span className="hr-cell-stat hr-cell-count">
                        <span className="hr-stat-value hr-stat-value--muted">{(isBan ? (h.bans ?? 0) : h.matches).toLocaleString()}</span>
                      </span>
                      <span className="hr-cell-comment">
                        <span className="hr-comment">💬 {h.commentCount}</span>
                      </span>
                    </span>

                    {/* 手机卡片：排名 + 头像 + 名字 + Tier，下方三个数值 */}
                    <span className="md:hidden hr-mobile">
                      <span className="hr-mobile-head">
                        <span className={`hr-rank hr-rank--${medalTier || "normal"} font-comic`} aria-label={`${t("第")} ${h.rank} ${t("名")}`}>
                          {h.rank}
                        </span>
                        <HeroAvatar id={avatarId} name={displayName} short={fallbackShort} color={fallbackColor} size={30} className="hr-avatar" />
                        <span className="hr-hero-name">{displayName}</span>
                        <TierBadge tier={h.tier} />
                      </span>
                      <span className="hr-mobile-stats">
                        <span className="hr-mobile-stat">
                          <span className="hr-mobile-label">{isBan ? t("Ban率") : t("胜率")}</span>
                          <span className={`hr-mobile-value ${isBan ? "hr-stat-value--red" : "hr-stat-value--green"}`}>{(isBan ? banPct : wrPct).toFixed(2)}%</span>
                          <StatBar pct={isBan ? banPct : wrPct} color="var(--hr-red)" />
                        </span>
                        <span className="hr-mobile-stat">
                          <span className="hr-mobile-label">{isBan ? t("胜率") : t("登场率")}</span>
                          <span className="hr-mobile-value">{(isBan ? wrPct : pickPct).toFixed(2)}%</span>
                          <StatBar pct={isBan ? wrPct : pickPct} color="var(--hr-blue)" />
                        </span>
                        <span className="hr-mobile-stat">
                          <span className="hr-mobile-label">{isBan ? t("Ban次数") : t("场次")}</span>
                          <span className="hr-mobile-value">{(isBan ? (h.bans ?? 0) : h.matches).toLocaleString()}</span>
                        </span>
                      </span>
                    </span>
                  </button>

                  {isOpen && (
                    <div className="hr-detail">
                      <div className="hr-detail-meta">
                        <HeroAvatar id={avatarId} name={displayName} short={fallbackShort} color={fallbackColor} size={48} className="hr-avatar" />
                        <div className="hr-detail-chips">
                          <span>{t("层级")} <b>{h.tier || "—"}</b></span>
                          {isBan && (
                            <>
                              <span>{t("Ban率")} <b className="hr-stat-value--red">{banPct.toFixed(2)}%</b></span>
                              <span>{t("Ban次数")} {(h.bans ?? 0).toLocaleString()}</span>
                              <span>{t("样本场次")} {data.banMatches.toLocaleString()}</span>
                            </>
                          )}
                          <span>{t("平均胜率")} <b className="hr-stat-value--green">{wrPct.toFixed(2)}%</b></span>
                          <span>{t("登场率")} {pickPct.toFixed(2)}%</span>
                          <span>{t("样本场次")} {h.matches.toLocaleString()}</span>
                        </div>
                      </div>
                      <HeroRankingComments heroKey={h.short_name} heroName={displayName} me={me} />
                    </div>
                  )}
                </div>
              );
            })}
            {heroes.length === 0 && (
              <div className="hr-empty">{t("没有找到匹配的英雄")}</div>
            )}
          </div>

          {/* 数据来源说明：统一标注为第三方网站，不展示具体站点与外链 */}
          <div className="hr-source">
            <div>
              {t("数据来源")}：{t("第三方网站")}
              {" · "}{isBan ? t("Ban数据来自第三方网站，仅供参考") : t("胜率数据来自第三方网站，仅供参考")}
            </div>
            <div>{t("Tier 强度由第三方社区维护")}</div>
          </div>
        </>
      )}
    </div>
  );
}
