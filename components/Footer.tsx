"use client";

import { useI18n } from "@/lib/i18n";

export default function Footer() {
  const { t } = useI18n();
  return (
    <footer className="bg-black border-t-4 border-marvel-red text-white mt-12">
      <div className="max-w-6xl mx-auto px-4 py-6 text-center">
        <p className="font-comic text-xl text-marvel-yellow comic-title-tight">{t("神人争锋")}</p>
        <p className="text-sm text-gray-400 mt-2">{t("记录漫威争锋的神人时刻 · 纯图一乐，请勿当真")}</p>

        <div className="mt-5 pt-4 border-t-2 border-white/15 flex flex-col sm:flex-row items-center justify-center gap-3">
          <span className="inline-block bg-marvel-yellow border-2 border-black text-black font-comic text-sm px-4 py-1.5 -rotate-1 shadow-[3px_3px_0_0_#fff]">
            <span className="text-marvel-red">Open Source</span>
          </span>
          <span className="text-xs md:text-sm text-gray-300">
            {t("本站为开源项目，仅供玩家交流娱乐")}
          </span>
        </div>

        <div className="mt-4 pt-3 border-t border-white/10 max-w-2xl mx-auto">
          <p className="text-xs leading-relaxed text-gray-400">
            {t("免责声明：本站由个人维护，精力有限，已尽可能采取一切可行措施管理社区内容；用户发布的内容由发布者本人负责，本站及开发者不为其背书，也不替其承担任何责任。")}
          </p>
        </div>
      </div>
    </footer>
  );
}
