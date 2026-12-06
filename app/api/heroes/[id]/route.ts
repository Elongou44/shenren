import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { isValidComment, isValidUploadImages } from "@/lib/validation";
import { getNetRank } from "@/lib/net-rank";

/** 神人详情（标签全部、吐槽数、赞踩、净值排名） */
export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const hero = await prisma.hero.findUnique({
      where: { id: params.id },
      include: {
        creator: { select: { username: true, isAdmin: true } },
        tags: { include: { votes: true }, orderBy: { createdAt: "asc" } },
        votes: { orderBy: { createdAt: "asc" } },
        _count: { select: { comments: true } },
      },
    });
    if (!hero) return NextResponse.json({ error: "神人不存在" }, { status: 404 });

    const currentUser = await getCurrentUser();
    const isOwner = !!currentUser && currentUser.id === hero.creatorId;
    const isCreator = isOwner;
    const myVote = hero.votes.find((v) => v.userId === currentUser?.id)?.value ?? 0;

    const likes = hero.votes.filter((v) => v.value === 1).length;
    const dislikes = hero.votes.filter((v) => v.value === -1).length;
    const { netRank, netTotal } = await getNetRank(hero.id, hero.board);

    // 兜底：清理历史遗留的 0 票标签
    const activeTags = hero.tags.filter((t) => t.votes.length > 0);
    const zeroVoteTagIds = hero.tags.filter((t) => t.votes.length === 0).map((t) => t.id);
    if (zeroVoteTagIds.length > 0) {
      await prisma.tag.deleteMany({ where: { id: { in: zeroVoteTagIds } } });
    }

    return NextResponse.json({
      id: hero.id,
      nickname: hero.nickname,
      board: hero.board,
      creatorName: hero.revealCreator ? hero.creator.username : null,
      creatorIsAdmin: hero.revealCreator ? hero.creator.isAdmin : false,
      createdAt: hero.createdAt,
      intro: hero.intro,
      introImages: (() => { try { return JSON.parse(hero.introImages); } catch { return []; } })(),
      introReplayId: hero.introReplayId,
      introVisible: true,
      commentsVisible: true,
      tagMode: "free",
      tagsVisible: true,
      likes,
      dislikes,
      net: likes - dislikes,
      hot: likes + dislikes + hero._count.comments,
      netRank,
      netTotal,
      isOwner,
      isCreator,
      myVote,
      hasInteraction: hero.votes.length + activeTags.length + hero._count.comments > 0,
      myTagCount: currentUser ? activeTags.filter((t) => t.creatorId === currentUser.id).length : 0,
      tags: activeTags
        .map((t) => ({ id: t.id, name: t.name, votes: t.votes.length }))
        .sort((a, b) => b.votes - a.votes),
    });
  } catch (error) {
    console.error("获取详情失败", error);
    return NextResponse.json({ error: "获取失败" }, { status: 500 });
  }
}

/** 修改神人简介：仅发布者本人可改 */
export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "请先登录" }, { status: 401 });

    const hero = await prisma.hero.findUnique({ where: { id: params.id } });
    if (!hero) return NextResponse.json({ error: "神人不存在" }, { status: 404 });
    if (user.id !== hero.creatorId) {
      return NextResponse.json({ error: "只有发布者可以修改简介" }, { status: 403 });
    }

    const body = await req.json();
    const { intro, introImages, introReplayId, board } = body;
    if (typeof intro !== "string" || !isValidComment(intro)) {
      return NextResponse.json({ error: "神人简介必填，需为1-200字" }, { status: 400 });
    }

    let cleanBoard: "red" | "black" | null = null;
    if (board !== undefined && board !== null && board !== hero.board) {
      if (board !== "red" && board !== "black") {
        return NextResponse.json({ error: "榜单参数错误" }, { status: 400 });
      }
      cleanBoard = board;
    }
    const cleanIntro = intro.trim();
    let cleanImages: string[] = [];
    if (introImages !== undefined) {
      if (!isValidUploadImages(introImages)) {
        return NextResponse.json({ error: "图片参数错误，仅支持站内上传的图片" }, { status: 400 });
      }
      cleanImages = introImages;
    }
    let cleanReplayId: string | null = null;
    if (introReplayId !== undefined && introReplayId !== null && introReplayId !== "") {
      if (typeof introReplayId !== "string" || !/^\d{10,13}$/.test(introReplayId.trim())) {
        return NextResponse.json({ error: "录像ID需为10-13位数字" }, { status: 400 });
      }
      cleanReplayId = introReplayId.trim();
    }

    await prisma.hero.update({
      where: { id: hero.id },
      data: {
        intro: cleanIntro,
        introImages: JSON.stringify(cleanImages),
        introReplayId: cleanReplayId,
        ...(cleanBoard ? { board: cleanBoard } : {}),
      },
    });
    return NextResponse.json({ ok: true, board: cleanBoard || hero.board });
  } catch (error) {
    console.error("修改简介失败", error);
    return NextResponse.json({ error: "修改失败" }, { status: 500 });
  }
}
