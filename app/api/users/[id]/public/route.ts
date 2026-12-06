import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

/** 用户公开资料（游客可读）：只返回可公开字段，不返回任何帖子明细。 */
export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const id = params.id;
  if (!id) return NextResponse.json({ error: "用户不存在" }, { status: 404 });
  try {
    const user = await prisma.user.findUnique({
      where: { id },
      select: { id: true, username: true, isAdmin: true, isDeleted: true, createdAt: true },
    });
    if (!user) return NextResponse.json({ error: "用户不存在" }, { status: 404 });

    const [heroCount, commentCount] = await Promise.all([
      prisma.hero.count({ where: { creatorId: user.id } }),
      prisma.comment.count({ where: { userId: user.id } }),
    ]);

    return NextResponse.json({
      user: {
        id: user.id,
        username: user.isDeleted ? "已注销用户" : user.username,
        isAdmin: user.isAdmin,
        isDeleted: user.isDeleted,
        createdAt: user.createdAt.toISOString(),
      },
      historyNames: [],
      stats: { heroCount, commentCount },
    });
  } catch (error) {
    console.error("获取用户公开资料失败", error);
    return NextResponse.json({ error: "获取失败" }, { status: 500 });
  }
}
