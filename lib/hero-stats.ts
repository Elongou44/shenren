import { prisma } from "@/lib/db";

/**
 * 重算单个神人的冗余计数字段（likesCount / dislikesCount / commentCount / netScore / hotScore）。
 * 所有会改变赞踩/吐槽的写路径都必须调用本函数，保证冗余字段与真实关联数据一致。
 *
 * 口径必须与 lib/hero-list.ts 保持一致：
 * - 赞/踩：HeroVote.value = 1 / -1
 * - 有效吐槽数：按 createdAt desc 排序后，同一用户连续发言只算 1 条；
 * - netScore = 赞 - 踩
 * - hotScore = 赞 + 踩 + 有效吐槽数
 */
export async function recalcHeroStats(heroId: string): Promise<void> {
  const hero = await prisma.hero.findUnique({
    where: { id: heroId },
    include: {
      votes: { select: { value: true } },
      comments: { select: { userId: true }, orderBy: { createdAt: "desc" } },
    },
  });
  if (!hero) return;

  const likes = hero.votes.filter((v) => v.value === 1).length;
  const dislikes = hero.votes.filter((v) => v.value === -1).length;

  // 连续同一人只算 1 条（comments 已按 createdAt desc）
  let commentCount = 0;
  let lastUserId: string | null = null;
  for (const c of hero.comments) {
    if (c.userId !== lastUserId) {
      commentCount++;
      lastUserId = c.userId;
    }
  }

  await prisma.hero.update({
    where: { id: heroId },
    data: {
      likesCount: likes,
      dislikesCount: dislikes,
      commentCount,
      netScore: likes - dislikes,
      hotScore: likes + dislikes + commentCount,
    },
  });
}

/**
 * 批量初始化所有神人的冗余字段（backfill）。
 * 供部署/迁移时执行一次；幂等，可重复运行。
 */
export async function backfillAllHeroStats(): Promise<number> {
  const heroes = await prisma.hero.findMany({ select: { id: true } });
  for (const h of heroes) await recalcHeroStats(h.id);
  return heroes.length;
}
