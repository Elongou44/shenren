"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n";

type Props = {
  variant?: "nav" | "menu" | "banner"; // nav=桌面顶部导航, menu=移动端下拉菜单, banner=首页头图
  onOpen?: () => void;
};

export default function DonateButton({ variant = "nav", onOpen }: Props) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);

  // 弹窗打开时锁定背景滚动 + 支持 Esc 关闭
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open]);

  function openModal() {
    // 先打开弹窗，再（移动端）收起菜单。onOpen 可能卸载本按钮所在菜单，
    // 用 setTimeout 延后，避免同一次批处理里 setOpen 被卸载的组件吞掉。
    setOpen(true);
    if (onOpen) setTimeout(onOpen, 0);
  }

  const trigger = variant === "banner" ? (
    <button
      type="button"
      onClick={openModal}
      data-testid="donate-open-banner"
      className="group relative inline-flex items-center gap-2 bg-marvel-yellow text-black border-[3px] border-black cut-corner px-5 py-2 font-comic text-base md:text-lg shadow-[4px_4px_0_0_#0a0a0a] transition-all hover:bg-white active:translate-x-[2px] active:translate-y-[2px] active:shadow-[2px_2px_0_0_#0a0a0a]"
    >
      <span className="text-marvel-red text-xl leading-none group-hover:scale-125 transition-transform">♥</span>
      {t("赞赏以支持运营")}
    </button>
  ) : variant === "menu" ? (
    <button
      type="button"
      onClick={openModal}
      data-testid="donate-open-menu"
      className="flex items-center gap-2.5 px-3.5 py-2 cut-corner border-2 border-black font-comic text-lg transition-all active:translate-x-[2px] active:translate-y-[2px] bg-marvel-yellow shadow-[3px_3px_0_0_#0a0a0a]"
    >
      <span className="text-marvel-red">♥</span>{t("赞赏以支持运营")}
    </button>
  ) : (
    <button
      type="button"
      onClick={openModal}
      data-testid="donate-open-nav"
      className="btn-comic bg-marvel-yellow px-3 py-1.5 text-sm whitespace-nowrap hover:bg-marvel-energy transition-colors"
      title={t("赞赏以支持运营")}
    >
      <span className="text-marvel-red">♥</span> {t("赞赏")}
    </button>
  );

  return (
    <>
      {trigger}
      {open && (
        <div
          className="veil-glass fixed inset-0 z-[100] flex items-center justify-center p-4"
          onClick={() => setOpen(false)}
          data-testid="donate-modal"
        >
          <div
            className="glass-panel glass-pop relative border-4 border-black p-5 max-w-sm w-full shadow-[10px_10px_0_0_#ffd400]"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={t("关闭")}
              data-testid="donate-close"
              className="absolute -top-3 -right-3 w-8 h-8 bg-marvel-red text-white border-2 border-black cut-corner font-bold text-lg hover:bg-black transition-colors"
            >
              ×
            </button>
            <div className="text-center">
              <h2 className="font-comic text-2xl text-marvel-red comic-title mb-2">{t("赞赏以支持运营")}</h2>
              {/* 永久免费承诺 · 醒目徽章 */}
              <div className="inline-flex items-center gap-1.5 bg-black text-marvel-energy border-2 border-marvel-energy cut-corner px-3 py-1 font-comic text-xs md:text-sm mb-3">
                <span className="text-marvel-yellow">✔</span> {t("本站永久免费 · 承诺永不收费")}
              </div>
              <p className="text-xs text-gray-500 mt-4 leading-relaxed">
                {t("本站所有功能永久免费，绝无任何收费项目。")}<br />
                {t("码纯属自愿，不扫也能正常使用全部功能，放心玩~")}
              </p>
              <Link
                href="/thanks"
                onClick={() => setOpen(false)}
                data-testid="donate-thanks-link"
                className="inline-block mt-3 font-comic text-sm text-marvel-red underline hover:text-black"
              >
                {t("查看感谢墙")} →
              </Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
