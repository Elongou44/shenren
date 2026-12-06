import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

/** 我发布的神人列表（个人中心用，全部正常上榜） */
export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "请先登录" }, { status: 401 });

    const heroes = await prisma.hero.findMany({
      where: { creatorId: user.id },
      orderBy: { createdAt: "desc" },
      select: {
        id: true, nickname: true, board: true, intro: true, createdAt: true,
        likesCount: true, dislikesCount: true, commentCount: true,
      },
    });

    const items = heroes.map((h) => ({
      id: h.id,
      nickname: h.nickname,
      board: h.board,
      intro: h.intro || "",
      status: "active",
      likes: h.likesCount,
      dislikes: h.dislikesCount,
      comments: h.commentCount,
      createdAt: h.createdAt.toISOString(),
      review: null,
    }));

    return NextResponse.json({ items });
  } catch (error) {
    console.error("获取我的神人列表失败", error);
    return NextResponse.json({ error: "获取失败" }, { status: 500 });
  }
}
