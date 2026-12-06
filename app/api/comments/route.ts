import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { isValidComment, isValidUploadImages } from "@/lib/validation";
import { recalcHeroStats } from "@/lib/hero-stats";

/** 获取某神人的吐槽列表（无限滚动 + 按时间/点赞排序） */
export async function GET(req: NextRequest) {
  try {
    const params = req.nextUrl.searchParams;
    const heroId = params.get("heroId");
    const sort = params.get("sort") || "time";
    const cursor = params.get("cursor") || "";
    const limit = Math.min(parseInt(params.get("limit") || "10"), 30);
    if (!heroId) return NextResponse.json({ error: "缺少heroId" }, { status: 400 });

    const currentUser = await getCurrentUser();
    const currentUserId = currentUser?.id || "";
    const memorySort = sort === "likes";
    const comments = await prisma.comment.findMany({
      where: { heroId },
      include: { user: { select: { id: true, username: true, isDeleted: true } }, votes: true },
      orderBy: { createdAt: "desc" },
      ...(memorySort ? {} : { take: limit + 1, skip: cursor ? 1 : 0, ...(cursor ? { cursor: { id: cursor } } : {}) }),
    });

    const enriched = comments.map((c) => ({
      id: c.id,
      content: c.content,
      images: (() => { try { return JSON.parse(c.images || "[]"); } catch { return []; } })(),
      replayId: c.replayId || null,
      createdAt: c.createdAt,
      userId: c.userId,
      username: c.user.isDeleted ? "已注销用户" : c.user.username,
      likes: c.votes.filter((v) => v.value === 1).length,
      dislikes: c.votes.filter((v) => v.value === -1).length,
      myVote: c.votes.find((v) => v.userId === currentUserId)?.value ?? 0,
    }));

    let ordered = enriched;
    if (memorySort) {
      ordered = [...enriched].sort((a, b) => b.likes - a.likes || b.createdAt.getTime() - a.createdAt.getTime());
      if (cursor) {
        const idx = ordered.findIndex((c) => c.id === cursor);
        ordered = idx >= 0 ? ordered.slice(idx + 1) : ordered;
      }
    }
    const hasMore = ordered.length > limit;
    const page = ordered.slice(0, limit);
    return NextResponse.json({ items: page, hasMore, nextCursor: hasMore ? page[page.length - 1]?.id : null, commentsVisible: true });
  } catch (error) {
    console.error("获取吐槽失败", error);
    return NextResponse.json({ error: "获取失败" }, { status: 500 });
  }
}

/** 发布吐槽（文字+图片） */
export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "请先登录" }, { status: 401 });

    const body = await req.json();
    const { heroId, content, images, replayId } = body;
    if (!heroId || typeof content !== "string" || !isValidComment(content)) {
      return NextResponse.json({ error: "吐槽内容需为1-200字" }, { status: 400 });
    }
    if (!isValidUploadImages(images)) {
      return NextResponse.json({ error: "图片参数错误，仅支持站内上传的图片" }, { status: 400 });
    }
    let cleanReplayId: string | null = null;
    if (replayId !== undefined && replayId !== null && replayId !== "") {
      if (typeof replayId !== "string" || !/^\d{10,13}$/.test(replayId.trim())) {
        return NextResponse.json({ error: "录像ID需为10-13位数字" }, { status: 400 });
      }
      cleanReplayId = replayId.trim();
    }

    const hero = await prisma.hero.findUnique({ where: { id: heroId } });
    if (!hero) return NextResponse.json({ error: "神人不存在" }, { status: 404 });

    const comment = await prisma.comment.create({
      data: { content: content.trim(), heroId, userId: user.id, images: JSON.stringify(images), replayId: cleanReplayId },
    });
    await recalcHeroStats(heroId);
    return NextResponse.json({ ok: true, id: comment.id });
  } catch (error) {
    console.error("发布吐槽失败", error);
    return NextResponse.json({ error: "发布失败" }, { status: 500 });
  }
}
