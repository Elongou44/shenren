import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getPoll } from "@/lib/polls";
import { getCurrentUser } from "@/lib/auth";

/** 后台只读：某议题最近投票时间线（不含 voterId/IP，防止个人信息外泄）。 */
export async function GET(req: NextRequest) {
  try {
    const admin = await getCurrentUser();
    if (!admin?.isAdmin) return NextResponse.json({ error: "无权限" }, { status: 403 });

    const key = req.nextUrl.searchParams.get("key") || "";
    if (!getPoll(key)) {
      return NextResponse.json({ error: "议题不存在" }, { status: 404 });
    }

    const votes = await prisma.pollVote.findMany({
      where: { pollKey: key },
      orderBy: { updatedAt: "desc" },
      take: 30,
      select: { value: true, updatedAt: true },
    });

    return NextResponse.json({
      ok: true,
      recent: votes.map((v) => ({ value: v.value, at: v.updatedAt.toISOString() })),
    });
  } catch (error) {
    console.error("读取投票明细失败", error);
    return NextResponse.json({ error: "读取失败" }, { status: 500 });
  }
}
