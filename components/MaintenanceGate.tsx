"use client";

import { useTheme } from "@/lib/theme";

type Props = {
  title: string;
  content: string;
  titleEn: string;
  contentEn: string;
};

/**
 * 闭站维护页：全屏覆盖，展示管理员配置的公告文案。
 * 去品牌化版本——刻意不展示站点名称、语言切换、优化建议表单等任何可识别站点身份的元素，
 * 避免维护期间被第三方从页面内容反推出站点真实身份。深浅色切换为通用控件，予以保留。
 */
export default function MaintenanceGate({ title, content, titleEn, contentEn }: Props) {
  const { theme, toggle: toggleTheme } = useTheme();
  // 维护页统一按管理员配置的中文文案展示；英文文案保留字段以兼容后台配置，但不主动暴露语言入口。
  const displayTitle = title || "站点维护中";
  const displayContent = content || "站点正在维护中，暂不提供服务，感谢你的理解与耐心等待。";

  return (
    <div
      className="maintenance-bg min-h-screen flex flex-col items-center justify-center px-4 py-10 bg-marvel-red"
      style={{ backgroundImage: "repeating-linear-gradient(45deg,rgba(0,0,0,.08) 0 12px,transparent 12px 24px)" }}
    >
      <div className="w-full max-w-xl">
        <div className="mb-4 flex justify-end">
          <button
            type="button"
            onClick={toggleTheme}
            className="px-3 py-1 border-2 border-black bg-white text-sm font-bold shadow-[3px_3px_0_#000]"
            aria-label={theme === "dark" ? "切换到明亮模式" : "切换到暗黑模式"}
          >
            {theme === "dark" ? "☀" : "☾"}
          </button>
        </div>

        <div className="bg-white border-[6px] border-black shadow-[12px_12px_0_#000] p-7 sm:p-10 text-center">
          <span className="inline-block bg-marvel-energy border-[3px] border-black px-4 py-1 font-black text-sm shadow-[3px_3px_0_#000] -rotate-3 mb-5">
            SYSTEM MAINTENANCE
          </span>
          <div className="text-6xl mb-3">🛠️</div>
          <h1 className="font-comic text-3xl sm:text-4xl font-black text-black leading-tight mb-5">{displayTitle}</h1>

          {displayContent ? (
            <div className="text-left whitespace-pre-wrap break-words text-gray-800 text-[15px] leading-8 bg-gray-50 border-l-[6px] border-marvel-energy px-4 py-3 mb-2">
              {displayContent}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
