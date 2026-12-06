"use client";

import { useState } from "react";
import { heroAvatarUrl } from "@/lib/hero-avatars";

type Props = {
  /** 本站 roster id（头像文件名） */
  id: string;
  /** 图片 alt / title 用的英雄名 */
  name: string;
  /** 加载失败时回退色块上显示的简称 */
  short?: string;
  /** 回退色块的主题色 */
  color?: string;
  /** 像素尺寸（宽高相同） */
  size?: number;
  className?: string;
};

/**
 * 英雄头像：优先显示本地 WebP，加载失败（如 gorr/nightcrawler 无图）自动回退到
 * 与 HeroPicksArea 同款的彩色简称块，避免破图。
 */
export default function HeroAvatar({
  id,
  name,
  short = "?",
  color = "#1F2937",
  size = 40,
  className = "",
}: Props) {
  const [failed, setFailed] = useState(false);
  const src = heroAvatarUrl(id);

  if (!failed) {
    return (
      <img
        src={src}
        alt={name}
        title={name}
        width={size}
        height={size}
        loading="lazy"
        onError={() => setFailed(true)}
        className={`object-cover shrink-0 ${className}`}
        style={{ width: size, height: size }}
      />
    );
  }

  // 回退：彩色切角简称块
  return (
    <span
      title={name}
      className={`flex items-center justify-center font-comic text-white cut-corner shrink-0 ${className}`}
      style={{ width: size, height: size, backgroundColor: color, fontSize: Math.max(11, size * 0.42) }}
    >
      {short}
    </span>
  );
}
