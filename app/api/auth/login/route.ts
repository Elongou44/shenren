import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { verifyPassword, createSession } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { username, password } = body;

    if (typeof username !== "string" || typeof password !== "string") {
      return NextResponse.json({ error: "请填写用户名和密码" }, { status: 400 });
    }

    const user = await prisma.user.findUnique({ where: { username: username.trim() } });
    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      return NextResponse.json({ error: "账号或密码错误" }, { status: 401 });
    }

    await createSession(user.id);
    return NextResponse.json({
      ok: true,
      user: { id: user.id, username: user.username, isAdmin: user.isAdmin },
    });
  } catch (error) {
    console.error("登录失败", error);
    return NextResponse.json({ error: "登录失败，请稍后重试" }, { status: 500 });
  }
}
