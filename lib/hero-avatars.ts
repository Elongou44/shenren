/**
 * 英雄头像（本地维护）：public/hero-avatars/{本站 roster id}.webp
 * 头像来源 rivalsheroes.com，下载脚本 scripts/download-hero-avatars.mjs。
 * 展示须署名 rivalsheroes.com（英雄榜已署名）。
 *
 * 榜单 short_name 沿用历史 key（保持吐槽外键稳定），本站 id 与 key 多数同名，
 * 少数不同——此处映射与数据源 lib/rivalsheroes.ts 的 ROSTER_TO_HEROKEY 保持一致。
 */

// 榜单 key → 本站 HERO_ROSTER id（与 lib/rivalsheroes.ts 的 ROSTER_TO_HEROKEY 对应）
const KEY_TO_ROSTER: Record<string, string> = {
  "deadpool-vanguard": "deadpool",
  "deadpool-duelist": "deadpool-c",
  "deadpool-strategist": "deadpool-s",
  "cloak-dagger": "cloak-and-dagger",
  "jeff-the-land-shark": "jeff-land-shark",
};

/** 榜单 short_name → 头像文件名 key（本站 roster id） */
export function heroKeyToRosterId(shortName: string): string {
  return KEY_TO_ROSTER[shortName] || shortName;
}

/** 本站 roster id → 头像 URL */
export function heroAvatarUrl(rosterId: string): string {
  return `/hero-avatars/${rosterId}.webp`;
}
