import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
import { isRateLimited, RATE_LIMITS } from "@/lib/ratelimit";
import { canTag } from "@/lib/permissions";
import { checkSensitiveDetailed, isValidTag, sensitiveErrorMessage } from "@/lib/validation";
import { getContentVisibility } from "@/lib/content-visibility";

/** 点击标签 = 投票+1，再点 = 取消（取消自己的）；标签已存在则合并投票 */
export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "请先登录" }, { status: 401 });
    const can = canTag(user);
    if (!can.ok) return NextResponse.json({ error: can.reason }, { status: 403 });

    // 仅自由模式允许自由标签投票/添加；hidden/fixed 模式拒绝非管理员（含作者本人），管理员不受限
    const vis = await getContentVisibility();
    if (!user.isAdmin && vis.tagMode !== "free") {
      return NextResponse.json({ error: vis.tagMode === "fixed" ? "当前为固定标签模式，请点击预置标签" : "标签功能已暂停" }, { status: 403 });
    }

    if (isRateLimited(`tag:${user.id}`, RATE_LIMITS.tag.max, RATE_LIMITS.tag.window)) {
      return NextResponse.json({ error: "标签操作过于频繁" }, { status: 429 });
    }

    const { heroId, name } = await req.json();
    if (!heroId || typeof name !== "string") {
      return NextResponse.json({ error: "参数错误" }, { status: 400 });
    }
    const clean = name.trim();
    if (!isValidTag(clean)) {
      return NextResponse.json({ error: "标签只能是1-6个汉字" }, { status: 400 });
    }

    const hero = await prisma.hero.findUnique({ where: { id: heroId } });
    if (!hero) return NextResponse.json({ error: "神人不存在" }, { status: 404 });

    const hit = await checkSensitiveDetailed(clean);
    if (hit) return NextResponse.json({ error: sensitiveErrorMessage(hit) }, { status: 400 });

    // 查找或创建标签（同名同神人自动合并）
    let tag = await prisma.tag.findUnique({
      where: { name_heroId: { name: clean, heroId } },
    });
    if (!tag) {
      // 每人每神人最多添加 3 条标签：仅统计「新建」的标签（投票已有标签不占额度）
      const myTagCount = await prisma.tag.count({
        where: { heroId, creatorId: user.id },
      });
      if (myTagCount >= 3) {
        return NextResponse.json(
          { error: "每个神人最多添加 3 条标签" },
          { status: 400 }
        );
      }
      tag = await prisma.tag.create({
        data: { name: clean, heroId, creatorId: user.id },
      });
    }

    // 切换投票
    const existingVote = await prisma.tagVote.findUnique({
      where: { tagId_userId: { tagId: tag.id, userId: user.id } },
    });
    if (existingVote) {
      await prisma.tagVote.delete({ where: { id: existingVote.id } });
    } else {
      await prisma.tagVote.create({
        data: { tagId: tag.id, userId: user.id },
      });
    }

    const voteCount = await prisma.tagVote.count({ where: { tagId: tag.id } });

    // 无人投票的标签自动删除（创建者取消自己的票后票数归零）
    let deleted = false;
    if (voteCount === 0) {
      await prisma.tag.delete({ where: { id: tag.id } });
      deleted = true;
    }

    await logActivity({
      userId: user.id, username: user.username, action: "标签投票", category: "tag",
      target: hero.nickname,
      detail: `标签「${clean}」· ${existingVote ? (deleted ? "取消·标签移除" : "取消") : "投票"}`, headers: req.headers,
    });
    // 返回操作后该用户在此神人下仍存在的标签数，前端据此同步上限提示
    const myTagCount = await prisma.tag.count({ where: { heroId, creatorId: user.id } });
    return NextResponse.json({
      ok: true,
      tagId: tag.id,
      votes: voteCount,
      voted: !existingVote,
      deleted,
      myTagCount,
    });
  } catch (error) {
    console.error("标签操作失败", error);
    return NextResponse.json({ error: "操作失败" }, { status: 500 });
  }
}
