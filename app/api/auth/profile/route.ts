import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser, hashPassword } from "@/lib/auth";

/** 获取当前资料 + 个人中心统计 */
export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "请先登录" }, { status: 401 });
    const [heroCount, commentCount, unreadCount] = await Promise.all([
      prisma.hero.count({ where: { creatorId: user.id } }),
      prisma.comment.count({ where: { userId: user.id } }),
      prisma.notification.count({ where: { userId: user.id, isRead: false } }),
    ]);
    return NextResponse.json({
      user: { id: user.id, username: user.username, isAdmin: user.isAdmin },
      stats: { heroCount, commentCount, unreadCount },
    });
  } catch (error) {
    console.error("获取资料失败", error);
    return NextResponse.json({ error: "获取失败" }, { status: 500 });
  }
}

/** 修改个人资料：用户名直接生效（唯一性校验），密码直接生效 */
export async function PUT(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "请先登录" }, { status: 401 });

    const body = await req.json();
    const { username, password } = body;
    const updateData: { username?: string; passwordHash?: string } = {};

    if (username !== undefined) {
      if (typeof username !== "string" || !username.trim() || username.trim().length > 20) {
        return NextResponse.json({ error: "用户名需为1-20字符" }, { status: 400 });
      }
      const clean = username.trim();
      if (clean !== user.username) {
        const dup = await prisma.user.findUnique({ where: { username: clean } });
        if (dup) return NextResponse.json({ error: "用户名已被占用" }, { status: 400 });
        updateData.username = clean;
      }
    }

    if (password !== undefined) {
      if (typeof password !== "string" || !password) {
        return NextResponse.json({ error: "密码不能为空" }, { status: 400 });
      }
      updateData.passwordHash = await hashPassword(password);
    }

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json({ error: "没有要修改的内容" }, { status: 400 });
    }

    await prisma.user.update({ where: { id: user.id }, data: updateData });
    return NextResponse.json({
      ok: true,
      user: { id: user.id, username: updateData.username ?? user.username, isAdmin: user.isAdmin },
    });
  } catch (error) {
    console.error("修改资料失败", error);
    return NextResponse.json({ error: "修改失败" }, { status: 500 });
  }
}
