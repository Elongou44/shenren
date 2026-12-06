import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser, destroySession } from "@/lib/auth";
import { recalcHeroStats } from "@/lib/hero-stats";

/** 注销账号：用户名永久保留，内容保留（显示"已注销用户"），清除登录凭据与投票关系。 */
export async function DELETE(_req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "请先登录" }, { status: 401 });

    const affectedHeroIds = await prisma.heroVote.findMany({
      where: { userId: user.id },
      select: { heroId: true },
      distinct: ["heroId"],
    });

    await prisma.$transaction(async (tx) => {
      await tx.heroVote.deleteMany({ where: { userId: user.id } });
      await tx.commentVote.deleteMany({ where: { userId: user.id } });
      await tx.tagVote.deleteMany({ where: { userId: user.id } });
      await tx.session.deleteMany({ where: { userId: user.id } });
      await tx.notification.deleteMany({ where: { userId: user.id } });
      await tx.user.update({
        where: { id: user.id },
        data: { isDeleted: true, passwordHash: "__deleted__" },
      });
    });

    for (const { heroId } of affectedHeroIds) await recalcHeroStats(heroId);
    await destroySession();
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("注销失败", error);
    return NextResponse.json({ error: "注销失败" }, { status: 500 });
  }
}
