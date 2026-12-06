import { NextRequest, NextResponse } from "next/server";
import { isValidComment, isValidNickname, isValidUploadImages } from "@/lib/validation";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { getHeroList } from "@/lib/hero-list";

/** 获取神人列表（多维排序 / 搜索 / 无限滚动 / 每张卡片附一条热门评论） */
export async function GET(req: NextRequest) {
  try {
    const params = req.nextUrl.searchParams;
    const result = await getHeroList({
      sort: params.get("sort") || undefined,
      q: params.get("q") || undefined,
      cursor: params.get("cursor") || undefined,
      limit: parseInt(params.get("limit") || "12"),
      board: params.get("board"),
    });
    return NextResponse.json(result);
  } catch (error) {
    console.error("获取神人列表失败", error);
    return NextResponse.json({ error: "获取失败" }, { status: 500 });
  }
}

/** 创建神人卡（登录即可发布，昵称全网唯一） */
export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "请先登录" }, { status: 401 });

    const body = await req.json();
    const { nickname, intro, introImages, introReplayId, board, revealCreator } = body;
    if (typeof nickname !== "string" || !isValidNickname(nickname)) {
      return NextResponse.json({ error: "昵称需为1-20字符" }, { status: 400 });
    }
    const clean = nickname.trim();
    const cleanBoard = board === "red" ? "red" : "black";
    const cleanReveal = revealCreator === true;

    if (typeof intro !== "string" || !isValidComment(intro)) {
      return NextResponse.json({ error: "神人简介必填，需为1-200字" }, { status: 400 });
    }
    const cleanIntro = intro.trim();
    let cleanImages: string[] = [];
    let cleanReplayId: string | null = null;
    if (introImages !== undefined) {
      if (!isValidUploadImages(introImages)) {
        return NextResponse.json({ error: "图片参数错误，仅支持站内上传的图片" }, { status: 400 });
      }
      cleanImages = introImages;
    }
    if (introReplayId !== undefined && introReplayId !== null && introReplayId !== "") {
      if (typeof introReplayId !== "string" || !/^\d{10,13}$/.test(introReplayId.trim())) {
        return NextResponse.json({ error: "录像ID需为10-13位数字" }, { status: 400 });
      }
      cleanReplayId = introReplayId.trim();
    }

    const dup = await prisma.hero.findUnique({ where: { nickname: clean } });
    if (dup) return NextResponse.json({ error: "该神人已存在" }, { status: 400 });

    const hero = await prisma.hero.create({
      data: {
        nickname: clean, board: cleanBoard, revealCreator: cleanReveal, creatorId: user.id,
        intro: cleanIntro, introImages: JSON.stringify(cleanImages), introReplayId: cleanReplayId,
      },
    });
    return NextResponse.json({ ok: true, id: hero.id, nickname: hero.nickname, status: "active", message: "发布成功，已出现在榜单" });
  } catch (error) {
    console.error("创建神人失败", error);
    return NextResponse.json({ error: "创建失败" }, { status: 500 });
  }
}
