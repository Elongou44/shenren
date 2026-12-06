"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n";
import DonateButton from "@/components/DonateButton";

type Donation = {
  id: string;
  donorName: string;
  message: string | null;
  donatedAt: string;
};

/** 网站上线日（北京时间，自然日）。已运行天数以此为起点计算。 */
const SITE_LAUNCH = { year: 2026, month: 11, day: 25 };

/** 按北京时间自然日计算网站已运行天数（上线当天记为 0，次日为 1）。 */
function siteAgeDays(): number {
  const now = new Date();
  // 北京时间 = UTC+8，取北京时间的日历日期后按 UTC 归一，避免访问者时区影响
  const bj = new Date(now.getTime() + 8 * 3600 * 1000);
  const today = Date.UTC(bj.getUTCFullYear(), bj.getUTCMonth(), bj.getUTCDate());
  const launch = Date.UTC(SITE_LAUNCH.year, SITE_LAUNCH.month - 1, SITE_LAUNCH.day);
  return Math.max(0, Math.round((today - launch) / 86400000));
}

/** 感谢墙：只读展示管理员录入的赞赏记录，公开可见，不显示金额 */
export default function ThanksWall() {
  const { t } = useI18n();
  const [ageDays] = useState(() => siteAgeDays());
  const [items, setItems] = useState<Donation[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/donations", { cache: "no-store" });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const d = await res.json();
      setItems(d.items || []);
      setTotal(d.total || 0);
    } catch {
      setError(t("感谢墙加载失败，请重试"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => { load(); }, [load]);

  function dateLabel(iso: string) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  return (
    <div className="relative overflow-hidden bg-white border-b-4 border-black">
      <div className="absolute inset-0 halftone opacity-20" aria-hidden="true" />
      <div className="absolute inset-0 comic-rays rays-spin opacity-20" aria-hidden="true" />
      <div className="absolute top-0 right-0 w-40 h-32 bg-marvel-yellow opacity-90" style={{ clipPath: "polygon(100% 0, 100% 100%, 0 0)" }} aria-hidden="true" />

      <div className="relative z-10 max-w-6xl mx-auto px-4 py-14 md:py-20">
        <div className="text-center">
          <span className="inline-block -rotate-2 bg-black text-marvel-yellow font-comic text-xs md:text-sm px-4 py-1 cut-corner tracking-widest">♥ COMMUNITY SUPPORT</span>
          <h1 className="mt-4 font-comic text-5xl md:text-7xl text-marvel-red comic-title">{t("感谢墙")}</h1>
          <p className="mt-3 inline-block bg-white/90 border-2 border-black px-4 py-1 font-bold text-sm md:text-lg -rotate-1">
            {t("感谢每一位支持本站运营的神人")}
          </p>
          <p className="mt-2 text-xs md:text-sm text-gray-600">
            {t("本站永久免费，所有支持都来自自愿。每一份心意，我们都记在这里。")}
          </p>
          <p className="mt-1 text-[11px] md:text-xs text-gray-500">
            {t("排名不分先后，按赞赏时间从最早到最晚排列。")}
          </p>
          <div className="mt-4">
            <span className="inline-block bg-black text-marvel-yellow border-2 border-black cut-corner px-4 py-1 font-comic text-xs md:text-sm shadow-[3px_3px_0_0_#000]">
              {t("本站已运行 {n} 天").replace("{n}", String(ageDays))}
            </span>
          </div>
        </div>

        {!loading && !error && total > 0 && (
          <div className="mt-8 text-center">
            <span className="inline-block bg-marvel-energy border-2 border-black cut-corner px-4 py-1 font-comic text-sm shadow-[3px_3px_0_0_#000]">
              {t("已有")} <b className="text-marvel-red text-lg">{total}</b> {t("位神人给予支持")}
            </span>
          </div>
        )}

        {loading ? (
          <p className="mt-12 text-center font-comic text-lg animate-pulse">{t("加载中...")}</p>
        ) : error ? (
          <div className="mt-12 text-center">
            <p className="text-marvel-red font-bold">{error}</p>
            <button onClick={load} className="btn-comic bg-marvel-yellow px-5 py-2 mt-4">{t("重新加载")}</button>
          </div>
        ) : items.length === 0 ? (
          <div className="mt-12 max-w-xl mx-auto card-comic p-8 text-center">
            <div className="text-5xl mb-3">♥</div>
            <p className="font-comic text-xl mb-2">{t("还没有赞赏记录")}</p>
            <p className="text-sm text-gray-600 mb-5">{t("你的一份心意，就是本站继续更新的动力。")}</p>
            <DonateButton variant="banner" />
          </div>
        ) : (
          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5" data-testid="thanks-list">
            {items.map((d) => (
              <article key={d.id} data-testid="thanks-card" className="relative bg-white border-4 border-black cut-corner p-5 shadow-[6px_6px_0_0_#000] hover:-translate-y-1 transition-transform">
                <div className="absolute -top-3 -left-3 w-8 h-8 bg-marvel-red text-white border-2 border-black cut-corner flex items-center justify-center text-lg shadow-[2px_2px_0_0_#000]">♥</div>
                <h2 className="font-comic text-2xl text-black mb-2 break-words">{d.donorName}</h2>
                {d.message ? (
                  <p className="text-sm text-gray-800 leading-relaxed whitespace-pre-wrap break-words min-h-[3rem]">「{d.message}」</p>
                ) : (
                  <p className="text-sm text-gray-400 italic min-h-[3rem]">{t("谢谢你，神人榜因你而更精彩")}</p>
                )}
                <div className="mt-4 pt-3 border-t-2 border-dashed border-black/20 text-xs text-gray-500 font-comic">{dateLabel(d.donatedAt)}</div>
              </article>
            ))}
          </div>
        )}

        <div className="mt-12 text-center">
          <DonateButton variant="banner" />
          <p className="mt-3 text-xs text-gray-500">{t("赞赏完全自愿，不赞赏也能正常使用全部功能")}</p>
          <Link href="/" className="inline-block mt-4 text-sm font-bold underline hover:text-marvel-red">{t("返回榜单")}</Link>
        </div>
      </div>
      <div className="energy-bar" />
    </div>
  );
}
