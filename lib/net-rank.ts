import { prisma } from "@/lib/db";

export type NetRankInfo = {
  netRank: number;   // 在本榜内的净值排名（1 起）；0 表示无数据/未上榜
  netTotal: number;  // 本榜参与排名的神人总数
};

/**
 * 计算某神人在其所属榜单（红/黑）内的净值排名。
 * 口径与首页净值榜一致：仅 reviewStatus=active 且未冻结的神人参与，
 * 按冗余字段 netScore 降序，同分时 createdAt 再 id 决胜（与 getHeroList 完全一致）。
 *
 * 用于神人详情/分享图展示「净值第几名」。排名为实时计算，不缓存。
 */
export async function getNetRank(heroId: string, board: string): Promise<NetRankInfo> {
  try {
    const rows = await prisma.hero.findMany({
      where: { board },
      select: { id: true, netScore: true, createdAt: true },
      orderBy: [{ netScore: "desc" }, { createdAt: "desc" }, { id: "desc" }],
    });
    const total = rows.length;
    const idx = rows.findIndex((r) => r.id === heroId);
    if (idx < 0) return { netRank: 0, netTotal: total };
    return { netRank: idx + 1, netTotal: total };
  } catch {
    return { netRank: 0, netTotal: 0 };
  }
}
