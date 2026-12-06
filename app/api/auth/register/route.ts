import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { hashPassword, createSession } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { username, password } = body;

    if (typeof username !== "string" || typeof password !== "string" || !username.trim() || !password) {
      return NextResponse.json({ error: "请填写用户名和密码" }, { status: 400 });
    }
    const cleanUsername = username.trim();
    if (cleanUsername.length > 20) {
      return NextResponse.json({ error: "用户名不能超过20字符" }, { status: 400 });
    }

    const existing = await prisma.user.findUnique({ where: { username: cleanUsername } });
    if (existing) {
      return NextResponse.json({ error: "用户名已被占用" }, { status: 400 });
    }

    // 管理员判定：优先取 ADMIN_USERNAME；未配置时首个注册用户成为管理员
    const adminName = process.env.ADMIN_USERNAME?.trim();
    const userCount = adminName ? 0 : await prisma.user.count();
    const isAdmin = adminName ? cleanUsername === adminName : userCount === 0;

    let user;
    try {
      user = await prisma.user.create({
        data: { username: cleanUsername, passwordHash: await hashPassword(password), isAdmin },
      });
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      if (msg.includes("Unique constraint") || msg.includes("UNIQUE")) {
        return NextResponse.json({ error: "注册未成功，请稍后重试" }, { status: 403 });
      }
      throw e;
    }

    await createSession(user.id);
    return NextResponse.json({
      ok: true,
      user: { id: user.id, username: user.username, isAdmin: user.isAdmin },
    });
  } catch (error) {
    console.error("注册失败", error);
    return NextResponse.json({ error: "注册失败，请稍后重试" }, { status: 500 });
  }
}
