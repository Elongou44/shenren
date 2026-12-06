import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { isRateLimited, RATE_LIMITS } from "@/lib/ratelimit";
import { logActivity } from "@/lib/activity";

/** 对吐槽赞/踩（互斥，纯计数不做折叠） */
export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "请先登录" }, { status: 401 });

    if (isRateLimited(`vote:${user.id}`, RATE_LIMITS.vote.max, RATE_LIMITS.vote.window)) {
      return NextResponse.json({ error: "操作过于频繁" }, { status: 429 });
    }

    const { value } = await req.json();
    if (value !== 1 && value !== -1) {
      return NextResponse.json({ error: "无效的投票值" }, { status: 400 });
    }

    const comment = await prisma.comment.findUnique({
      where: { id: params.id },
      include: { hero: { select: { nickname: true } } },
    });
    if (!comment) return NextResponse.json({ error: "吐槽不存在" }, { status: 404 });
    // 防自投票：不能给自己发布的吐槽点赞/点踩（与神人自投票口径一致）
    if (comment.userId === user.id) {
      return NextResponse.json({ error: "不能给自己发布的吐槽投票" }, { status: 403 });
    }

    const existing = await prisma.commentVote.findUnique({
      where: { commentId_userId: { commentId: params.id, userId: user.id } },
    });

    if (!existing) {
      await prisma.commentVote.create({
        data: { commentId: params.id, userId: user.id, value },
      });
    } else if (existing.value === value) {
      await prisma.commentVote.delete({ where: { id: existing.id } });
    } else {
      await prisma.commentVote.update({ where: { id: existing.id }, data: { value } });
    }

    const votes = await prisma.commentVote.findMany({ where: { commentId: params.id } });
    await logActivity({
      userId: user.id, username: user.username, action: "吐槽赞踩", category: "vote",
      target: comment.hero.nickname,
      detail: `吐槽 ${params.id.slice(0, 8)} · ${value === 1 ? "赞" : "踩"}`, headers: req.headers,
    });
    return NextResponse.json({
      ok: true,
      likes: votes.filter((v) => v.value === 1).length,
      dislikes: votes.filter((v) => v.value === -1).length,
      myVote: existing?.value === value ? 0 : value,
    });
  } catch (error) {
    console.error("投票失败", error);
    return NextResponse.json({ error: "投票失败" }, { status: 500 });
  }
}
