import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import type { HeroData } from "@/components/feed/types";

/**
 * 榜单列表查询与加工（服务端）。
 * net/hot 排序走 Hero 表冗余字段 + 数据库 orderBy + keyset 游标分页。
 */
export type HeroListParams = {
  sort?: string; // hot | time | net
  q?: string;
  cursor?: string;
  limit?: number;
  board?: string | null;
};

export type HeroListResult = {
  items: { type: "hero"; data: HeroData }[];
  hasMore: boolean;
  nextCursor: string | null;
};

type Cursor = { value: number; id: string } | { value: string; id: string };
function parseCursor(raw: string | undefined): Cursor | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { value: number | string; id: string };
    if (parsed?.id && parsed.value !== undefined) return parsed as Cursor;
  } catch {
    return { value: "", id: raw };
  }
  return null;
}

export async function getHeroList(params: HeroListParams): Promise<HeroListResult> {
  const sort = params.sort || "time";
  const q = (params.q || "").trim();
  const limit = Math.min(Math.max(params.limit ?? 12, 1), 30);
  const board = params.board;
  const cursor = parseCursor(params.cursor);
  const viewer = await getCurrentUser();

  const orderField = sort === "hot" ? "hotScore" : sort === "net" ? "netScore" : "createdAt";

  const where: Record<string, unknown> = {};
  if (q) where.nickname = { contains: q };
  if (board === "red" || board === "black") where.board = board;

  const cursorFilter: Record<string, unknown> = {};
  if (cursor) {
    cursorFilter.OR = [
      { [orderField]: { lt: cursor.value } },
      { [orderField]: cursor.value, id: { lt: cursor.id } },
    ];
  }

  const heroes = await prisma.hero.findMany({
    where: { ...where, ...cursorFilter },
    include: {
      creator: { select: { username: true, isAdmin: true } },
      tags: { include: { votes: true }, orderBy: { createdAt: "asc" } },
      votes: true,
      comments: { include: { votes: true }, orderBy: { createdAt: "desc" } },
      _count: { select: { comments: true, votes: true, tags: true } },
    },
    orderBy: [{ [orderField]: "desc" }, { createdAt: "desc" }, { id: "desc" }] as never,
    take: limit + 1,
  });

  const enriched = heroes.map((h) => {
    const likes = h.votes.filter((v) => v.value === 1).length;
    const dislikes = h.votes.filter((v) => v.value === -1).length;
    const revealed = h.revealCreator;
    const activeTags = h.tags.filter((t) => t.votes.length > 0);
    const tagCount = activeTags.length;

    let commentCount = 0;
    let lastCommentUser: string | null = null;
    for (const c of h.comments) {
      if (c.userId !== lastCommentUser) {
        commentCount++;
        lastCommentUser = c.userId;
      }
    }

    const hotCommentRaw = h.comments
      .map((c) => ({
        id: c.id,
        content: c.content,
        likes: c.votes.filter((v) => v.value === 1).length,
        dislikes: c.votes.filter((v) => v.value === -1).length,
        createdAt: c.createdAt.getTime(),
      }))
      .sort((a, b) => b.likes - a.likes || a.dislikes - b.dislikes || b.createdAt - a.createdAt)[0];

    const data: HeroData = {
      id: h.id,
      nickname: h.nickname,
      board: h.board as "red" | "black",
      intro: h.intro,
      introVisible: true,
      commentsVisible: true,
      tagMode: "free",
      tagsVisible: true,
      creatorName: revealed ? h.creator.username : null,
      creatorIsAdmin: revealed ? h.creator.isAdmin : false,
      createdAt: h.createdAt.toISOString(),
      likes,
      dislikes,
      myVote: viewer ? h.votes.find((v) => v.userId === viewer.id)?.value ?? 0 : 0,
      isCreator: !!viewer && h.creatorId === viewer.id,
      net: likes - dislikes,
      hot: likes + dislikes + commentCount,
      commentCount,
      tags: activeTags
        .map((t) => ({ id: t.id, name: t.name, votes: t.votes.length }))
        .sort((a, b) => b.votes - a.votes)
        .slice(0, 10),
      totalTags: tagCount,
      hotComment: hotCommentRaw
        ? { id: hotCommentRaw.id, content: hotCommentRaw.content, likes: hotCommentRaw.likes, dislikes: hotCommentRaw.dislikes }
        : null,
    };
    return data;
  });

  const hasMore = enriched.length > limit;
  const page = enriched.slice(0, limit);
  const lastRaw = heroes[page.length - 1];
  const nextCursor = hasMore && lastRaw
    ? JSON.stringify({
        value: orderField === "createdAt" ? lastRaw.createdAt.toISOString() : lastRaw[orderField as keyof typeof lastRaw],
        id: lastRaw.id,
      })
    : null;

  return { items: page.map((data) => ({ type: "hero" as const, data })), hasMore, nextCursor };
}
