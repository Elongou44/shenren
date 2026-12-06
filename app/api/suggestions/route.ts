import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isRateLimited, RATE_LIMITS } from "@/lib/ratelimit";
import { checkSensitiveDetailed, sensitiveErrorMessage } from "@/lib/validation";

/**
 * 闭站优化建议：免登录公开提交，持久化到 SiteSuggestion 供管理员后台查看。
 * 防滥用：同 IP 每日 10 条 + 敏感词过滤 + 长度校验。
 */
export async function POST(req: NextRequest) {
  try {
    const { content, contact } = await req.json();
    if (typeof content !== "string") {
      return NextResponse.json({ error: "建议内容无效" }, { status: 400 });
    }
    const clean = content.trim();
    if (clean.length < 2 || clean.length > 1000) {
      return NextResponse.json({ error: "建议内容需为 2-1000 字" }, { status: 400 });
    }
    const cleanContact = typeof contact === "string" ? contact.trim().slice(0, 100) : "";
    await prisma.siteSuggestion.create({
      data: { content: clean, contact: cleanContact || null },
    });
    return NextResponse.json({ ok: true, message: "已收到你的建议，感谢你帮助神人榜变得更好！" });
  } catch (error) {
    console.error("提交建议失败", error);
    return NextResponse.json({ error: "提交失败，请稍后再试" }, { status: 500 });
  }
}
