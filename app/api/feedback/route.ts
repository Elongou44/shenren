import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
import { isRateLimited, RATE_LIMITS } from "@/lib/ratelimit";
import { checkSensitiveDetailed, isValidFeedback, sensitiveErrorMessage } from "@/lib/validation";
import { verifyTurnstile } from "@/lib/turnstile";

/**
 * 意见箱：仅注册用户可用，工单支持多轮对话。
 * POST           — 提交意见（action 缺省）
 * POST action=reply — 用户对已有工单追问/补充
 * POST action=markRead — 用户标记已读管理员最新回复
 * GET            — 查看当前用户的意见及完整对话时间线
 */

/** 提交意见 / 追问 */
export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "请先登录后再提交意见" }, { status: 401 });

    const body = await req.json();
    const action = body.action;

    // ---- 用户标记已读：只清自己侧的新回复提示，不影响管理员侧状态 ----
    if (action === "markRead") {
      const { feedbackId } = body;
      if (typeof feedbackId !== "string" || !feedbackId) {
        return NextResponse.json({ error: "工单无效" }, { status: 400 });
      }
      const fb = await prisma.feedback.findUnique({
        where: { id: feedbackId },
        select: { userId: true, userRead: true },
      });
      if (!fb) return NextResponse.json({ error: "工单不存在" }, { status: 404 });
      if (fb.userId !== user.id) return NextResponse.json({ error: "无权操作该工单" }, { status: 403 });

      if (!fb.userRead) {
        // updateMany 保证幂等：重复点击只记一次日志
        const r = await prisma.feedback.updateMany({
          where: { id: feedbackId, userRead: false },
          data: { userRead: true },
        });
        if (r.count > 0) {
          await logActivity({
            userId: user.id, username: user.username, action: "标记意见已读", category: "feedback",
            target: "意见工单", detail: feedbackId, headers: req.headers,
          });
        }
      }
      return NextResponse.json({ ok: true });
    }

    // ---- 用户追问已有工单 ----
    if (action === "reply") {
      const { feedbackId, content, turnstileToken } = body;
      if (typeof feedbackId !== "string" || !feedbackId) {
        return NextResponse.json({ error: "工单无效" }, { status: 400 });
      }
      if (typeof content !== "string" || !isValidFeedback(content)) {
        return NextResponse.json({ error: "回复内容需为 1-500 字" }, { status: 400 });
      }
      // 工单必须属于当前用户
      const fb = await prisma.feedback.findUnique({ where: { id: feedbackId }, select: { userId: true, status: true } });
      if (!fb) return NextResponse.json({ error: "工单不存在" }, { status: 404 });
      if (fb.userId !== user.id) return NextResponse.json({ error: "无权操作该工单" }, { status: 403 });

      if (isRateLimited(`feedbackReply:${user.id}`, RATE_LIMITS.feedbackReply.max, RATE_LIMITS.feedbackReply.window)) {
        return NextResponse.json({ error: "追问太频繁，请稍后再试（每小时最多 30 条）" }, { status: 429 });
      }
      if (!(await verifyTurnstile(turnstileToken))) {
        return NextResponse.json({ error: "人机验证失败" }, { status: 400 });
      }
      const hit = await checkSensitiveDetailed(content);
      if (hit) return NextResponse.json({ error: sensitiveErrorMessage(hit) }, { status: 400 });

      const clean = content.trim();
      await prisma.feedbackMessage.create({
        data: { feedbackId, sender: "user", content: clean },
      });
      // 用户追问后：工单回到待管理员处理并重置管理员未读；用户看过对话，自己侧置为已读
      await prisma.feedback.update({
        where: { id: feedbackId },
        data: { status: "pending", isRead: false, userRead: true },
      });
      await logActivity({
        userId: user.id, username: user.username, action: "追问意见", category: "feedback",
        target: clean.slice(0, 40), detail: feedbackId, headers: req.headers,
      });
      return NextResponse.json({ ok: true });
    }

    // ---- 提交新意见 ----
    if (isRateLimited(`feedback:${user.id}`, RATE_LIMITS.feedback.max, RATE_LIMITS.feedback.window)) {
      return NextResponse.json({ error: "今日意见提交次数已用完（每天最多 5 条）" }, { status: 429 });
    }

    const { content, category, turnstileToken } = body;
    if (typeof content !== "string" || !isValidFeedback(content)) {
      return NextResponse.json({ error: "意见内容需为 1-500 字" }, { status: 400 });
    }
    const cat = ["suggestion", "bug", "other"].includes(category) ? category : "suggestion";

    if (!(await verifyTurnstile(turnstileToken))) {
      return NextResponse.json({ error: "人机验证失败" }, { status: 400 });
    }

    const hit = await checkSensitiveDetailed(content);
    if (hit) return NextResponse.json({ error: sensitiveErrorMessage(hit) }, { status: 400 });

    // 内容去重：同用户 1 分钟内相同内容拦截
    const recent = await prisma.feedback.findFirst({
      where: {
        userId: user.id,
        content: content.trim(),
        createdAt: { gte: new Date(Date.now() - 60000) },
      },
    });
    if (recent) return NextResponse.json({ error: "请不要重复提交相同内容" }, { status: 400 });

    const clean = content.trim();
    // 工单 + 首条用户消息在同一事务创建，保证对话时间线完整
    const feedback = await prisma.$transaction(async (tx) => {
      const fb = await tx.feedback.create({
        data: { content: clean, category: cat, userId: user.id },
      });
      await tx.feedbackMessage.create({
        data: { feedbackId: fb.id, sender: "user", content: clean },
      });
      return fb;
    });
    await logActivity({
      userId: user.id, username: user.username, action: "提交意见", category: "feedback",
      target: clean.slice(0, 40), detail: cat, headers: req.headers,
    });
    return NextResponse.json({ ok: true, id: feedback.id });
  } catch (error) {
    console.error("意见箱操作失败", error);
    return NextResponse.json({ error: "操作失败" }, { status: 500 });
  }
}

/** 查看我的意见（含完整对话时间线） */
export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "请先登录" }, { status: 401 });
    const items = await prisma.feedback.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true,
        content: true,
        category: true,
        status: true,
        isRead: true,
        userRead: true,
        reply: true,
        repliedAt: true,
        createdAt: true,
        messages: { orderBy: { createdAt: "asc" }, select: { id: true, sender: true, content: true, createdAt: true } },
      },
    });
    return NextResponse.json({ items });
  } catch (error) {
    console.error("获取意见失败", error);
    return NextResponse.json({ error: "获取失败" }, { status: 500 });
  }
}
