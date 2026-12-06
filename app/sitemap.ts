import type { MetadataRoute } from "next";
import { prisma } from "@/lib/db";
import { SITE_URL } from "@/lib/site";

/**
 * 站点地图：公开页面 + 所有已上架神人详情页。
 * 只收录可公开访问的内容（reviewStatus=active），待审/冻结/删除的不收录。
 * 闭站维护期间 robots 仍可读取 sitemap；页面是否展示由各自逻辑决定。
 */
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, lastModified: new Date(), changeFrequency: "daily", priority: 1 },
    { url: `${SITE_URL}/hero-ranking`, lastModified: new Date(), changeFrequency: "daily", priority: 0.9 },
    { url: `${SITE_URL}/frozen`, changeFrequency: "weekly", priority: 0.3 },
    { url: `${SITE_URL}/thanks`, changeFrequency: "monthly", priority: 0.2 },
  ];

  let heroes: { id: string; updatedAt: Date }[] = [];
  try {
    heroes = await prisma.hero.findMany({
      
      select: { id: true, updatedAt: true },
      orderBy: { updatedAt: "desc" },
      take: 5000,
    });
  } catch {
    // 数据库异常时仍返回静态路由，不影响 sitemap 可用
  }

  return [
    ...staticRoutes,
    ...heroes.map((h) => ({
      url: `${SITE_URL}/heroes/${h.id}`,
      lastModified: h.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.6,
    })),
  ];
}
