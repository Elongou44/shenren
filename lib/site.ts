/**
 * 站点对外地址与名称（供 sitemap / canonical / OG / 分享图二维码使用）。
 * 优先读环境变量 SITE_URL，未配置时回退到已绑定的公网域名。
 * 注意：这里只放公开域名，不涉及任何数据源域名。
 */
export const SITE_URL = (process.env.SITE_URL || "https://aa6eb1afc483380e9.app.workbuddy.host").replace(/\/$/, "");

export const SITE_NAME_ZH = "神人争锋";
export const SITE_NAME_EN = "Legend Rivals";

export function absoluteUrl(path: string): string {
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}
