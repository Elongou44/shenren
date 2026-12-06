"use client";

import { useI18n } from "@/lib/i18n";

/**
 * 发布者署名：明牌显示 @用户名（站长带徽章），匿名显示匿名标识。
 * 发布者被永久封禁时追加红色徽章——只提示账号状态，不暴露匿名发布者的身份。
 */
export default function CreatorLine({
  name,
  isAdmin,
  compact,
  banned,
}: {
  name: string | null;
  isAdmin: boolean;
  compact?: boolean;
  banned?: boolean;
}) {
  const { t } = useI18n();
  const size = compact ? "text-[9px] md:text-[11px]" : "text-xs";
  const bannedBadge = banned ? (
    <span
      className={`ml-1 inline-block font-comic font-bold bg-marvel-red text-white border border-black px-1 py-0.5 cut-corner ${
        compact ? "text-[8px] md:text-[9px]" : "text-[10px]"
      }`}
    >
      {t("发布者已陨落")}
    </span>
  ) : null;

  if (!name) {
    return (
      <span className={`${size} text-gray-500 font-bold`}>
        {t("🕶️ 匿名发布")}
        {bannedBadge}
      </span>
    );
  }
  return (
    <span className={`${size} font-bold text-gray-600`}>
      👤 <span className="text-marvel-blue-dark">@{name}</span>
      {isAdmin && (
        <span className="ml-1 bg-marvel-red text-white border border-black px-1 py-0.5 cut-corner">{t("站长")}</span>
      )}
      {bannedBadge}
    </span>
  );
}
