import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { isValidComment, isValidUploadImages } from "@/lib/validation";

/** 吐槽回复（多层，可回复回复）：GET 公开列表 / POST 发布 / DELETE 作者自删 */

async function isReplyEnabled(): Promise<boolean> {
  const sw = await prisma.replySwitch.findUnique({ where: { id: "main" } });
  return sw ? sw.enabled : true;
}

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const rows = await prisma.commentReply.findMany({
      where: { commentId: params.id },
      include: {
        user: { select: { id: true, username: true, isDeleted: true } },
        targetUser: { select: { username: true, isDeleted: true } },
      },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    });
    const items = rows.map((r) => ({
      id: r.id,
      content: r.content,
      images: (() => { try { return JSON.parse(r.images || "[]"); } catch { return []; } })(),
      commentId: r.commentId,
      parentId: r.parentId || null,
      createdAt: r.createdAt,
      userId: r.userId,
      username: r.user.isDeleted ? "已注销用户" : r.user.username,
      targetName: r.targetUser ? (r.targetUser.isDeleted ? "已注销用户" : r.targetUser.username) : null,
    }));
    return NextResponse.json({ items, enabled: await isReplyEnabled() });
  } catch (error) {
    console.error("获取回复失败", error);
    return NextResponse.json({ error: "获取失败" }, { status: 500 });
  }
}

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "请先登录" }, { status: 401 });
    if (!(await isReplyEnabled())) {
      return NextResponse.json({ error: "回复功能已暂停" }, { status: 403 });
    }

    const body = await req.json();
    const { content, images, parentId } = body;
    if (typeof content !== "string" || !isValidComment(content)) {
      return NextResponse.json({ error: "回复内容需为1-200字" }, { status: 400 });
    }
    if (!isValidUploadImages(images)) {
      return NextResponse.json({ error: "图片参数错误，仅支持站内上传的图片" }, { status: 400 });
    }

    const comment = await prisma.comment.findUnique({
      where: { id: params.id },
      include: { hero: { select: { nickname: true } } },
    });
    if (!comment) return NextResponse.json({ error: "吐槽不存在" }, { status: 404 });

    let targetUserId: string | null = null;
    if (parentId && typeof parentId === "string") {
      const parent = await prisma.commentReply.findFirst({
        where: { id: parentId, commentId: params.id },
        select: { userId: true },
      });
      if (!parent) return NextResponse.json({ error: "被回复的回复不存在" }, { status: 400 });
      targetUserId = parent.userId;
    } else {
      targetUserId = comment.userId;
    }

    const reply = await prisma.commentReply.create({
      data: {
        content: content.trim(), commentId: params.id, userId: user.id,
        parentId: parentId && typeof parentId === "string" ? parentId : null,
        targetUserId, images: JSON.stringify(images),
      },
    });

    const displayName = user.isDeleted ? "已注销用户" : user.username;
    if (targetUserId && targetUserId !== user.id) {
      await prisma.notification.create({
        data: {
          userId: targetUserId,
          title: "有人回复了你",
          content: `${displayName} 在神人「${comment.hero.nickname}」的吐槽区回复了你：${content.trim().slice(0, 60)}`,
          href: `/heroes/${comment.heroId}#reply-${reply.id}`,
        },
      });
    }
    return NextResponse.json({ ok: true, id: reply.id });
  } catch (error) {
    console.error("发布回复失败", error);
    return NextResponse.json({ error: "发布失败" }, { status: 500 });
  }
}

/** 作者删除自己的回复 */
export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "请先登录" }, { status: 401 });
    const body = await req.json();
    const replyId = body?.replyId;
    if (typeof replyId !== "string" || !replyId) {
      return NextResponse.json({ error: "参数错误" }, { status: 400 });
    }
    const reply = await prisma.commentReply.findUnique({ where: { id: replyId } });
    if (!reply) return NextResponse.json({ error: "回复不存在" }, { status: 404 });
    if (reply.userId !== user.id) return NextResponse.json({ error: "只能删除自己的回复" }, { status: 403 });
    if (reply.commentId !== params.id) return NextResponse.json({ error: "参数错误" }, { status: 400 });
    await prisma.commentReply.delete({ where: { id: replyId } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("删除回复失败", error);
    return NextResponse.json({ error: "删除失败" }, { status: 500 });
  }
}
