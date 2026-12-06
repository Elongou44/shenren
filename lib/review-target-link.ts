import { prisma } from "@/lib/db";

/**
 * 根据审核单的 action + targetId 批量反查「原文」所在的详情页路径（含定位锚点）。
 * - deleteHero   → /heroes/{id}
 * - deleteComment → /heroes/{heroId}#comment-{commentId}
 * - deleteReply   → /heroes/{heroId}#reply-{replyId}
 * 其余行为（warn/mute/ban 等无删除目标）返回 null。目标已被删除时也为 null。
 * 前台审核区与后台审核面板共用此函数，保证两处跳转口径一致。
 */
export async function buildReviewTargetLinks(
  rows: { id: string; action: string; targetId: string | null }[]
): Promise<Record<string, string | null>> {
  const result: Record<string, string | null> = {};
  const heroTs: { id: string; reviewId: string }[] = [];
  const commentTs: { id: string; reviewId: string }[] = [];
  const replyTs: { id: string; reviewId: string }[] = [];

  for (const r of rows) {
    result[r.id] = null;
    if (!r.targetId) continue;
    if (r.action === "deleteHero") heroTs.push({ id: r.targetId, reviewId: r.id });
    else if (r.action === "deleteComment") commentTs.push({ id: r.targetId, reviewId: r.id });
    else if (r.action === "deleteReply") replyTs.push({ id: r.targetId, reviewId: r.id });
  }

  try {
    const [heroes, comments, replies] = await Promise.all([
      heroTs.length
        ? prisma.hero.findMany({ where: { id: { in: heroTs.map((t) => t.id) } }, select: { id: true } })
        : [],
      commentTs.length
        ? prisma.comment.findMany({
            where: { id: { in: commentTs.map((t) => t.id) } },
            select: { id: true, heroId: true },
          })
        : [],
      replyTs.length
        ? prisma.commentReply.findMany({
            where: { id: { in: replyTs.map((t) => t.id) } },
            select: { id: true, comment: { select: { heroId: true } } },
          })
        : [],
    ]);

    const heroMap = new Map(heroes.map((h) => [h.id, h.id]));
    const commentMap = new Map(comments.map((c) => [c.id, c.heroId]));
    const replyMap = new Map(replies.map((r) => [r.id, r.comment.heroId]));

    for (const t of heroTs) {
      const id = heroMap.get(t.id);
      if (id) result[t.reviewId] = `/heroes/${id}`;
    }
    for (const t of commentTs) {
      const heroId = commentMap.get(t.id);
      if (heroId) result[t.reviewId] = `/heroes/${heroId}#comment-${t.id}`;
    }
    for (const t of replyTs) {
      const heroId = replyMap.get(t.id);
      if (heroId) result[t.reviewId] = `/heroes/${heroId}#reply-${t.id}`;
    }
  } catch {
    // 查询异常时保持全部为 null，审核区其余功能不受影响
  }

  return result;
}
