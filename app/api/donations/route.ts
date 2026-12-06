import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

/**
 * 公开读取赞赏感谢墙：仅返回管理员已启用的记录。
 * 不公开金额（本功能不采集金额）、录入管理员等后台字段。
 */
export async function GET() {
  try {
    const [items, total] = await Promise.all([
      prisma.donation.findMany({
        where: { enabled: true },
        select: { id: true, donorName: true, message: true, donatedAt: true },
        // 感谢墙按赞赏时间从最早到最晚排列（排名不分先后，仅按时间先后展示）
        orderBy: [{ donatedAt: "asc" }, { createdAt: "asc" }],
        take: 300,
      }),
      prisma.donation.count({ where: { enabled: true } }),
    ]);
    return NextResponse.json({ items, total });
  } catch (error) {
    console.error("感谢墙读取失败", error);
    return NextResponse.json({ items: [], total: 0 }, { status: 500 });
  }
}
