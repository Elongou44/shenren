import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
import { isRateLimited, RATE_LIMITS } from "@/lib/ratelimit";
import { recalcHeroStats } from "@/lib/hero-stats";

/** 对神人赞/踩（互斥：再点同一个取消，点相反的切换） */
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

    const hero = await prisma.hero.findUnique({ where: { id: params.id } });
    if (!hero) return NextResponse.json({ error: "神人不存在" }, { status: 404 });
    // 防自荐污染：发布者不能给自己发布的神人投票（红热瓜榜通用）
    if (hero.creatorId === user.id) {
      return NextResponse.json({ error: "不能给自己发布的神人投票" }, { status: 403 });
    }

    const existing = await prisma.heroVote.findUnique({
      where: { heroId_userId: { heroId: params.id, userId: user.id } },
    });

    if (!existing) {
      await prisma.heroVote.create({
        data: { heroId: params.id, userId: user.id, value },
      });
    } else if (existing.value === value) {
      // 再点同一个 = 取消
      await prisma.heroVote.delete({ where: { id: existing.id } });
    } else {
      // 点相反的 = 切换
      await prisma.heroVote.update({
        where: { id: existing.id },
        data: { value },
      });
    }

    // 维护冗余计数（供榜单数据库排序用）
    await recalcHeroStats(params.id);

    const votes = await prisma.heroVote.findMany({ where: { heroId: params.id } });
    await logActivity({
      userId: user.id, username: user.username, action: "神人赞踩", category: "vote",
      target: hero.nickname, detail: value === 1 ? "赞" : "踩", headers: req.headers,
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
