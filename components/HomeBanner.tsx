"use client";

import DonateButton from "@/components/DonateButton";
import CountUp from "@/components/CountUp";
import { useI18n } from "@/lib/i18n";

export default function HomeBanner({ heroCount, commentCount, tagCount, heroNew = 0, commentNew = 0, tagNew = 0, todayLabel = "" }: { heroCount: number; commentCount: number; tagCount: number; heroNew?: number; commentNew?: number; tagNew?: number; todayLabel?: string }) {
  const { t } = useI18n();
  return (
    <div data-intro-banner className="relative overflow-hidden bg-white border-b-4 border-black">
      {/* 黄红粗斜带 · 平面相对运动：两带分属独立图层，绕中心反向等速旋转 */}
      <div className="bands-orbit-stage" aria-hidden="true">
        <div
          className="band-layer band-yellow"
          style={{ background: "linear-gradient(115deg, transparent 0 39%, #ffd400 39% 47%, transparent 47% 100%)" }}
        />
        <div
          className="band-layer band-red"
          style={{ background: "linear-gradient(115deg, transparent 0 39%, rgba(230,36,41,.92) 39% 47%, transparent 47% 100%)" }}
        />
      </div>
      <div className="absolute inset-0 speed-lines speed-lines-flow opacity-40" />
      <div className="absolute inset-0 halftone opacity-25" />
      <div className="absolute inset-0 comic-rays rays-spin opacity-30" />
      <div className="absolute top-0 right-0 w-48 h-40 bg-black opacity-90" style={{ clipPath: "polygon(100% 0, 100% 100%, 0 0)" }} />
      <div className="absolute bottom-0 left-0 w-32 h-20 bg-black opacity-80" style={{ clipPath: "polygon(0 100%, 100% 100%, 0 0)" }} />

      <div className="relative z-10 max-w-6xl mx-auto px-4 py-14 md:py-20 text-center">
        <div className="inline-block -rotate-2 bg-black text-marvel-energy font-comic text-xs md:text-sm px-4 py-1 cut-corner tracking-widest">
          {t("⚡ MARVEL RIVALS · 神人档案局")}
        </div>
        <div className="flex justify-center mt-4">
          <div className="relative inline-block">
            <div className="title-glow pointer-events-none" aria-hidden="true" />
            <h1 className="relative font-comic text-6xl md:text-8xl text-black comic-title">{t("神人榜")}</h1>
          </div>
        </div>
        <p className="mt-3 inline-block bg-white/90 border-2 border-black px-4 py-1 text-black font-bold text-base md:text-xl -rotate-1">
          {t("漫威争锋的神人都在这儿了 · 操作型 / 整活型 / 逆天型")}
        </p>
        <div className="mt-4 inline-block bg-marvel-energy border-2 border-black px-4 py-1 font-comic text-sm rotate-1 cut-corner">
          {t("遇到离谱名场面？发出来一起乐呵！")}
        </div>
        {/* 站点统计 · HUD 面板 */}
        <div className="mt-8 flex flex-wrap justify-center gap-3 md:gap-5">
          {[
            [t("已收录神人"), heroCount, heroNew],
            [t("神人吐槽"), commentCount, commentNew],
            [t("神人标签"), tagCount, tagNew],
          ].map(([label, value, fresh]) => (
            // 外层不加 clip-path：角标用 -top/-right 溢出到卡片外，若挂在带 cut-corner 的元素上会被 clip-path 裁掉一半
            <div key={label as string} className="relative min-w-[120px] hover:-translate-y-1 transition-transform duration-200">
              <div className="stat-hud text-white border-2 border-marvel-energy px-5 py-2 cut-corner">
                <div className="font-comic text-3xl text-marvel-energy leading-none"><CountUp value={value as number} /></div>
                <div className="text-white/85 text-xs mt-1">{label as string}</div>
              </div>
              {(fresh as number) > 0 && (
                <span className="absolute -top-2 -right-2 z-10 bg-marvel-red text-white border-2 border-black cut-corner px-1.5 py-0.5 font-comic text-[11px] leading-none shadow-[2px_2px_0_0_#000]" title={`${t("今日新增")}（${todayLabel}）`}>
                  +{fresh as number} · {todayLabel}
                </span>
              )}
            </div>
          ))}
        </div>
        {/* 支持开发者入口 */}
        <div className="mt-6 flex flex-col items-center">
          <DonateButton variant="banner" />
        </div>
      </div>
      <div className="energy-bar" />
    </div>
  );
}
