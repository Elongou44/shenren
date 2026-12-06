"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useI18n } from "@/lib/i18n";
import { HERO_ROSTER, ROLE_META, type HeroRole } from "@/lib/heroes-roster";
import HeroAvatar from "@/components/HeroAvatar";

/** 常用英雄投票区：55 英雄全清单，色块+简称，点击投票/取消，按票数排序 */
export default function HeroPicksArea({ heroId, nickname, me, frozen = false }: { heroId: string; nickname: string; me: { id: string } | null; frozen?: boolean }) {
  const { t, lang } = useI18n();
  const [picks, setPicks] = useState<Record<string, number>>({});   // heroKey -> votes
  const [myPicks, setMyPicks] = useState<Set<string>>(new Set());  // 我投过的 heroKey
  const [role, setRole] = useState<"all" | HeroRole>("all");
  const [expanded, setExpanded] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState("");

  const loadPicks = useCallback(() => {
    fetch(`/api/heroes/${heroId}/picks`)
      .then((r) => r.json())
      .then((d) => {
        const map: Record<string, number> = {};
        for (const it of d.items || []) map[it.heroKey] = it.votes;
        setPicks(map);
        setMyPicks(new Set(d.myVotedKeys || []));
      })
      .catch(() => {});
  }, [heroId]);

  useEffect(() => { loadPicks(); }, [loadPicks]);

  async function togglePick(heroKey: string) {
    if (frozen) return;
    if (!me) return setMsg(t("请先登录再投票"));
    if (busy) return;
    setBusy(heroKey);
    try {
      const res = await fetch(`/api/heroes/${heroId}/picks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ heroKey }),
      });
      const d = await res.json();
      if (d.ok) {
        setMyPicks((prev) => {
          const next = new Set(prev);
          if (next.has(heroKey)) next.delete(heroKey);
          else next.add(heroKey);
          return next;
        });
        setPicks((prev) => {
          const next = { ...prev };
          if (d.deleted) delete next[heroKey];
          else next[heroKey] = d.votes;
          return next;
        });
        setMsg("");
      } else setMsg(d.error);
    } finally {
      setBusy(null);
    }
  }

  // 展示顺序：有票的按票数降序在前，其余按清单顺序；再按角色筛选
  const sorted = useMemo(() => {
    const voted = HERO_ROSTER.filter((h) => (picks[h.id] || 0) > 0)
      .sort((a, b) => (picks[b.id] || 0) - (picks[a.id] || 0));
    const rest = HERO_ROSTER.filter((h) => (picks[h.id] || 0) === 0);
    const all = [...voted, ...rest];
    return role === "all" ? all : all.filter((h) => h.role === role);
  }, [picks, role]);

  const visible = expanded ? sorted : sorted.slice(0, 16);
  const votedCount = myPicks.size;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <p className="font-comic text-xl">{t("🎮 「{name}」的常用英雄投票").replace("{name}", nickname)}</p>
        {votedCount > 0 && (
          <span className="bg-marvel-energy border-2 border-black px-2 py-0.5 font-comic text-sm cut-corner">
            {t("我已投")} {votedCount} {t("个英雄")}
          </span>
        )}
      </div>
      <p className="text-sm text-gray-700 font-bold mb-3">
        {frozen
          ? t("冻结期间英雄投票已暂停")
          : t("你觉得「{name}」最爱用哪些英雄？点一下投票，再点取消 · 可投多个").replace("{name}", nickname)}
      </p>

      {/* 角色筛选 */}
      <div className="flex flex-wrap gap-2 mb-4">
        {(["all", "vanguard", "duelist", "strategist"] as const).map((r) => (
          <button
            key={r}
            onClick={() => { setRole(r); setExpanded(false); }}
            className={`btn-comic px-3 py-1 text-xs ${role === r ? "bg-marvel-yellow text-black" : "bg-white text-black"}`}
          >
            {r === "all" ? t("全部") : t(ROLE_META[r].label)}
          </button>
        ))}
      </div>

      {/* 英雄网格 */}
      <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-2">
        {visible.map((h) => {
          const isMine = myPicks.has(h.id);
          const votes = picks[h.id] || 0;
          return (
            <button
              key={h.id}
              onClick={() => togglePick(h.id)}
              disabled={busy === h.id || frozen}
              title={`${t(h.name)} · ${t(ROLE_META[h.role].label)} · ${votes} ${t("票")}${frozen ? t("（冻结期间不可投票）") : isMine ? t("（已投，点击取消）") : t("（点击投票）")}`}
              className={`relative flex flex-col items-center gap-1 p-1.5 border-2 border-black transition-all disabled:opacity-60 ${
                isMine ? "bg-marvel-yellow shadow-[3px_3px_0_0_#111] -translate-y-0.5" : "bg-white hover:-translate-y-0.5 hover:shadow-[3px_3px_0_0_#111]"
              }`}
            >
              {/* 英雄头像（无头像或加载失败回退色块简称） */}
              <HeroAvatar
                id={h.id}
                name={t(h.name)}
                short={lang === "en"
                  ? t(h.name).split(/\s+/).map((w) => w[0]).join("").slice(0, 3).toUpperCase()
                  : h.short}
                color={h.color}
                size={52}
                className="border border-black/30"
              />
              {/* 名字 */}
              <span className="text-[11px] font-bold leading-tight text-center line-clamp-1 w-full">{t(h.name)}</span>
              {/* 票数角标 */}
              {votes > 0 && (
                <span className="absolute -top-1 -right-1 bg-marvel-red text-white text-[10px] font-comic px-1.5 py-0.5 border border-black rounded-full">
                  {votes}
                </span>
              )}
              {/* 已投打勾 */}
              {isMine && <span className="absolute -top-1 -left-1 text-sm">✅</span>}
            </button>
          );
        })}
      </div>

      {/* 展开/收起 */}
      {sorted.length > 16 && (
        <button
          onClick={() => setExpanded((v) => !v)}
          className="mt-3 text-sm font-bold text-marvel-blue hover:underline"
        >
          {expanded ? t("▲ 收起") : `▼ ${t("展开全部")} ${sorted.length} ${t("个英雄")}`}
        </button>
      )}
      {msg && <p className="text-sm text-marvel-red mt-2 font-bold">{msg}</p>}
    </div>
  );
}
