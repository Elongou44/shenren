import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
import { isRateLimited, RATE_LIMITS } from "@/lib/ratelimit";
import { canTag } from "@/lib/permissions";
import { HERO_BY_ID, isValidHeroId, ROLE_META } from "@/lib/heroes-roster";

/** 获取某神人的常用英雄投票数据（含当前用户已投的英雄 key 列表） */
export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const currentUser = await getCurrentUser();
    const picks = await prisma.heroPick.findMany({
      where: { heroId: params.id },
      include: { votes: true },
    });

    const myVotedKeys = currentUser
      ? picks
          .filter((p) => p.votes.some((v) => v.userId === currentUser.id))
          .map((p) => p.heroKey)
      : [];

    // 组装：只返回清单里仍存在的英雄，附元数据与票数，按票数降序
    const items = picks
      .map((p) => {
        const meta = HERO_BY_ID.get(p.heroKey);
        if (!meta) return null;
        return {
          heroKey: p.heroKey,
          name: meta.name,
          short: meta.short,
          role: meta.role,
          roleLabel: ROLE_META[meta.role].label,
          color: meta.color,
          votes: p.votes.length,
        };
      })
      .filter(Boolean)
      .sort((a, b) => b!.votes - a!.votes || a!.name.localeCompare(b!.name));

    return NextResponse.json({ items, myVotedKeys });
  } catch (error) {
    console.error("获取英雄投票失败", error);
    return NextResponse.json({ error: "获取失败" }, { status: 500 });
  }
}

/** 投票 / 取消投票（切换）：传 heroKey */
export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "请先登录" }, { status: 401 });
    const can = canTag(user);
    if (!can.ok) return NextResponse.json({ error: can.reason }, { status: 403 });

    if (isRateLimited(`heroPick:${user.id}`, RATE_LIMITS.heroPick.max, RATE_LIMITS.heroPick.window)) {
      return NextResponse.json({ error: "英雄投票操作过于频繁" }, { status: 429 });
    }

    const { heroKey } = await req.json();
    if (typeof heroKey !== "string" || !isValidHeroId(heroKey)) {
      return NextResponse.json({ error: "英雄不存在" }, { status: 400 });
    }

    const hero = await prisma.hero.findUnique({ where: { id: params.id } });
    if (!hero) return NextResponse.json({ error: "神人不存在" }, { status: 404 });

    // 查找或创建该神人-英雄关联
    let pick = await prisma.heroPick.findUnique({
      where: { heroId_heroKey: { heroId: params.id, heroKey } },
    });
    if (!pick) {
      pick = await prisma.heroPick.create({
        data: { heroId: params.id, heroKey, creatorId: user.id },
      });
    }

    // 切换投票
    const existingVote = await prisma.heroPickVote.findUnique({
      where: { heroPickId_userId: { heroPickId: pick.id, userId: user.id } },
    });
    if (existingVote) {
      await prisma.heroPickVote.delete({ where: { id: existingVote.id } });
    } else {
      await prisma.heroPickVote.create({
        data: { heroPickId: pick.id, userId: user.id },
      });
    }

    const voteCount = await prisma.heroPickVote.count({ where: { heroPickId: pick.id } });

    // 票数归零则删除该英雄关联（与标签一致）
    let deleted = false;
    if (voteCount === 0) {
      await prisma.heroPick.delete({ where: { id: pick.id } });
      deleted = true;
    }

    await logActivity({
      userId: user.id, username: user.username, action: "常用英雄投票", category: "vote",
      target: hero.nickname,
      detail: `英雄「${HERO_BY_ID.get(heroKey)?.name || heroKey}」· ${existingVote ? (deleted ? "取消·移除" : "取消") : "投票"}`, headers: req.headers,
    });
    return NextResponse.json({
      ok: true,
      heroKey,
      votes: voteCount,
      voted: !existingVote,
      deleted,
    });
  } catch (error) {
    console.error("英雄投票失败", error);
    return NextResponse.json({ error: "操作失败" }, { status: 500 });
  }
}
