import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { isRateLimited, RATE_LIMITS } from "@/lib/ratelimit";
import { canPublish } from "@/lib/permissions";
import { checkSensitiveDetailed, isValidComment, isValidUploadImages, sensitiveErrorMessage } from "@/lib/validation";
import { verifyTurnstile } from "@/lib/turnstile";
import { logActivity } from "@/lib/activity";
import { getRankingData } from "@/lib/rivalsheroes";

/** GET /api/hero-ranking/comments?heroKey=xxx —— 某英雄的吐槽（游标分页，按时间倒序） */
export async function GET(req: NextRequest) {
  try {
    const params = req.nextUrl.searchParams;
    const heroKey = params.get("heroKey");
    const cursor = params.get("cursor") || "";
    const limit = Math.min(parseInt(params.get("limit") || "10"), 30);
    if (!heroKey) return NextResponse.json({ error: "缺少 heroKey" }, { status: 400 });

    const currentUser = await getCurrentUser();
    const currentUserId = currentUser?.id || "";

    const rows = await prisma.heroRankingComment.findMany({
      where: { heroKey },
      include: { user: { select: { id: true, username: true, isDeleted: true } } },
      orderBy: { createdAt: "desc" },
      take: limit + 1,
      ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
    });

    const items = rows.slice(0, limit).map((c) => ({
      id: c.id,
      content: c.content,
      images: JSON.parse(c.images || "[]"),
      createdAt: c.createdAt,
      userId: c.userId,
      username: c.user.isDeleted ? "已注销用户" : c.user.username,
      canDelete: !!currentUser && (currentUser.id === c.userId || currentUser.isAdmin),
    }));
    const hasMore = rows.length > limit;
    return NextResponse.json({
      items,
      hasMore,
      nextCursor: hasMore ? items[items.length - 1]?.id : null,
    });
  } catch (error) {
    console.error("获取英雄榜吐槽失败", error);
    return NextResponse.json({ error: "获取失败" }, { status: 500 });
  }
}

/** POST —— 发布吐槽（登录、敏感词、Turnstile、限流、去重；heroKey 必须是榜单中的真实英雄） */
export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "请先登录" }, { status: 401 });
    const can = canPublish(user);
    if (!can.ok) return NextResponse.json({ error: can.reason }, { status: 403 });

    if (isRateLimited(`heroRankComment:${user.id}`, RATE_LIMITS.heroRankComment.max, RATE_LIMITS.heroRankComment.window)) {
      return NextResponse.json({ error: "今日英雄榜吐槽配额已用完" }, { status: 429 });
    }

    const body = await req.json();
    const { heroKey, content, images, turnstileToken } = body;
    if (typeof heroKey !== "string" || !heroKey || typeof content !== "string" || !isValidComment(content)) {
      return NextResponse.json({ error: "吐槽内容需为1-200字" }, { status: 400 });
    }
    if (!isValidUploadImages(images)) {
      return NextResponse.json({ error: "图片参数错误，仅支持站内上传的图片" }, { status: 400 });
    }
    if (!(await verifyTurnstile(turnstileToken))) {
      return NextResponse.json({ error: "人机验证失败" }, { status: 400 });
    }

    // 校验 heroKey 属于当前榜单，并取英雄名快照
    const { data } = await getRankingData();
    const hero = data.heroes.find((h) => h.short_name === heroKey);
    if (!hero) return NextResponse.json({ error: "英雄不存在" }, { status: 404 });

    const hit = await checkSensitiveDetailed(content);
    if (hit) return NextResponse.json({ error: sensitiveErrorMessage(hit) }, { status: 400 });

    // 内容去重：同用户 1 分钟内相同内容拦截
    const recent = await prisma.heroRankingComment.findFirst({
      where: { userId: user.id, heroKey, content: content.trim(), createdAt: { gte: new Date(Date.now() - 60000) } },
    });
    if (recent) return NextResponse.json({ error: "请不要重复发布相同内容" }, { status: 400 });

    const comment = await prisma.heroRankingComment.create({
      data: {
        heroKey,
        heroId: hero.hero_id,
        heroName: hero.name,
        content: content.trim(),
        userId: user.id,
        images: JSON.stringify(images || []),
      },
    });

    await logActivity({
      userId: user.id, username: user.username, action: "发布英雄榜吐槽", category: "heroRanking",
      target: hero.name, detail: `吐槽：${content.trim().slice(0, 40)}`, headers: req.headers,
    });
    return NextResponse.json({ ok: true, id: comment.id });
  } catch (error) {
    console.error("发布英雄榜吐槽失败", error);
    return NextResponse.json({ error: "发布失败" }, { status: 500 });
  }
}

/** DELETE /api/hero-ranking/comments?id=xxx —— 作者本人或管理员删除 */
export async function DELETE(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "请先登录" }, { status: 401 });
    const id = req.nextUrl.searchParams.get("id");
    if (!id) return NextResponse.json({ error: "缺少 id" }, { status: 400 });

    const comment = await prisma.heroRankingComment.findUnique({ where: { id } });
    if (!comment) return NextResponse.json({ error: "吐槽不存在" }, { status: 404 });
    if (comment.userId !== user.id && !user.isAdmin) {
      return NextResponse.json({ error: "只能删除自己的吐槽" }, { status: 403 });
    }

    await prisma.heroRankingComment.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("删除英雄榜吐槽失败", error);
    return NextResponse.json({ error: "删除失败" }, { status: 500 });
  }
}
