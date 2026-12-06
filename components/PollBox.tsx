"use client";

import { useCallback, useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n";
import type { PollConfig } from "@/lib/polls";

type PollData = {
  poll: PollConfig;
  counts: Record<string, number>;
  total: number;
  myVote: string | null;
};

/** 取（或生成）本机匿名投票标识，存 localStorage，仅用于去重，与账号/IP 无关。 */
function getVoterId(): string {
  const KEY = "sz_poll_voter_id";
  try {
    let id = localStorage.getItem(KEY);
    if (!id) {
      id = typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `v-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      localStorage.setItem(KEY, id);
    }
    return id;
  } catch {
    // 隐私模式禁用 localStorage 时，退化为会话内随机值（刷新后视为新设备）
    return `v-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
}

/** 闭站公投卡片：免登录投票，按设备匿名标识一机一票、可改票；投票后展示实时占比。 */
export default function PollBox({ pollKey }: { pollKey: string }) {
  const { t, lang } = useI18n();
  const [data, setData] = useState<PollData | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    try {
      const voterId = getVoterId();
      const res = await fetch(`/api/poll?key=${encodeURIComponent(pollKey)}&voterId=${encodeURIComponent(voterId)}`, { cache: "no-store" });
      const d = await res.json();
      if (d.ok) setData(d as PollData);
    } catch {
      // 首屏加载失败保持 null，不阻塞建议表单
    }
  }, [pollKey]);

  useEffect(() => {
    load();
  }, [load]);

  async function vote(value: string) {
    if (busy || !data?.poll.open) return;
    if (data.myVote === value) return; // 已投同一选项，忽略
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/poll", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: pollKey, value, voterId: getVoterId() }),
      });
      const d = await res.json();
      if (d.ok) {
        setData((prev) => (prev ? { ...prev, counts: d.counts, total: d.total, myVote: d.myVote } : prev));
        setMsg({ ok: true, text: t("投票成功，感谢你表态！") });
      } else {
        setMsg({ ok: false, text: d.error || t("投票失败，请稍后再试") });
      }
    } catch {
      setMsg({ ok: false, text: t("网络错误，请稍后再试") });
    } finally {
      setBusy(false);
    }
  }

  if (!data) return null;

  const { poll, counts, total, myVote } = data;
  const title = lang === "en" ? poll.titleEn : poll.title;
  const description = lang === "en" ? poll.descriptionEn : poll.description;
  const badge = lang === "en" ? poll.badgeEn : poll.badge;

  return (
    <section className="mt-7 text-left border-t-2 border-dashed border-black/30 pt-6">
      <span className="inline-block bg-marvel-energy border-[3px] border-black px-3 py-1 font-black text-xs shadow-[3px_3px_0_#000] -rotate-2 mb-3">
        {badge}
      </span>
      <h2 className="font-comic text-xl sm:text-2xl font-black text-black leading-snug mb-2">{title}</h2>
      <p className="text-sm text-gray-700 leading-7 mb-4">{description}</p>

      <div className="space-y-2">
        {poll.options.map((opt) => {
          const count = counts[opt.value] ?? 0;
          const pct = total === 0 ? 0 : Math.round((count / total) * 100);
          const selected = myVote === opt.value;
          const label = lang === "en" ? opt.labelEn : opt.label;
          const widest = count === Math.max(...poll.options.map((o) => counts[o.value] ?? 0)) && total > 0;
          return (
            <button
              key={opt.value}
              type="button"
              disabled={busy || !poll.open}
              onClick={() => vote(opt.value)}
              className={`relative w-full text-left border-[3px] border-black px-4 py-3 shadow-[4px_4px_0_#000] transition-all disabled:cursor-wait ${
                selected ? "bg-marvel-energy" : "bg-white hover:bg-yellow-50"
              } ${busy ? "opacity-70" : ""}`}
              aria-pressed={selected}
            >
              <div
                className="absolute inset-y-0 left-0 bg-marvel-red/25 pointer-events-none transition-all duration-500"
                style={{ width: `${pct}%` }}
              />
              <div className="relative flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 font-bold text-black">
                  <span className="text-xl">{opt.emoji}</span>
                  <span>{label}</span>
                  {selected && <span className="text-xs bg-black text-white px-2 py-0.5 ml-1">{t("我的选择")}</span>}
                </span>
                <span className="flex items-baseline gap-2 shrink-0">
                  {widest && <span className="text-xs font-black text-marvel-red">{t("领先")}</span>}
                  <b className="font-comic text-lg text-black">{pct}%</b>
                  <span className="text-xs text-gray-600">{count} {t("票")}</span>
                </span>
              </div>
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between gap-2 mt-3 flex-wrap">
        <p className="text-xs text-gray-600">
          {t("参与人数")} <b className="text-black">{total}</b> · {t("每台设备一票，改票请点另一侧")}
        </p>
        {myVote && (
          <p className="text-xs font-bold text-green-700">✓ {t("你已投票，可随时改票")}</p>
        )}
      </div>
      {msg && (
        <p className={`text-sm mt-2 font-bold ${msg.ok ? "text-green-700" : "text-marvel-red"}`}>{msg.text}</p>
      )}
    </section>
  );
}
