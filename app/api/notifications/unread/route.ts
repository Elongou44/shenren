import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

/** 顶部角标 + 新消息浮动提示用：当前用户未读站内消息数及最新一条（轻量、无副作用） */
export async function GET() {
  const user = await getCurrentUser();
  // 游客没有站内消息：返回空数据而非 401，避免公开页面控制台出现资源加载错误
  if (!user) {
    return NextResponse.json({ count: 0, latest: null });
  }
  try {
    const where = { userId: user.id, isRead: false };
    const [count, latest] = await Promise.all([
      prisma.notification.count({ where }),
      prisma.notification.findFirst({
        where,
        orderBy: { createdAt: "desc" },
        select: { id: true, title: true, content: true, href: true },
      }),
    ]);
    return NextResponse.json({ count, latest });
  } catch {
    return NextResponse.json({ count: 0, latest: null });
  }
}
