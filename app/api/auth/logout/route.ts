import { NextRequest, NextResponse } from "next/server";
import { destroySession, getCurrentUser } from "@/lib/auth";
import { logActivity } from "@/lib/activity";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (user) {
    await logActivity({
      userId: user.id, username: user.username, action: "退出登录", category: "auth", headers: req.headers,
    });
  }
  await destroySession();
  return NextResponse.json({ ok: true });
}
