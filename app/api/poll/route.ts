import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isRateLimited, RATE_LIMITS } from "@/lib/ratelimit";
import { getPoll } from "@/lib/polls";

/**
 * 闭站公投：免登录，按浏览器匿名标识（前端 localStorage UUID）一机一票、可改票。
 * GET  ?key=abstract-board&voterId=xxx  返回议题配置、各选项票数、我的投票、总票数。
 * POST { key, value, voterId }          投票/改票（同 key 同 voterId upsert）。
 * 不用 IP 作身份：公网网关下访客出口 IP 相同会互相覆盖，且 IP 属个人信息。
 * IP 仅用于限流（内存计数，不落库、不参与投票身份）。
 */

/** 匿名标识格式：前端 crypto.randomUUID() 生成的 UUID，宽松校验防异常输入 */
function validVoterId(v: unknown): v is string {
  return typeof v === "string" && /^[0-9a-zA-Z-]{8,64}$/.test(v);
}

export async function GET(req: NextRequest) {
  try {
    const key = req.nextUrl.searchParams.get("key") || "";
    const poll = getPoll(key);
    if (!poll) {
      return NextResponse.json({ error: "议题不存在" }, { status: 404 });
    }

    const voterId = req.nextUrl.searchParams.get("voterId") || "";
    const hasVoter = validVoterId(voterId);

    const grouped = await prisma.pollVote.groupBy({
      by: ["value"],
      where: { pollKey: key },
      _count: { _all: true },
    });
    const mine = hasVoter
      ? await prisma.pollVote.findUnique({
          where: { pollKey_voterId: { pollKey: key, voterId } },
          select: { value: true },
        })
      : null;

    const counts: Record<string, number> = {};
    for (const row of grouped) counts[row.value] = row._count._all;
    const total = grouped.reduce((sum, row) => sum + row._count._all, 0);

    return NextResponse.json({
      ok: true,
      poll,
      counts,
      total,
      myVote: mine?.value ?? null,
    });
  } catch (error) {
    console.error("读取公投失败", error);
    return NextResponse.json({ error: "读取失败，请稍后再试" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { key, value, voterId } = await req.json();
    if (typeof key !== "string" || typeof value !== "string") {
      return NextResponse.json({ error: "投票参数无效" }, { status: 400 });
    }
    const poll = getPoll(key);
    if (!poll) {
      return NextResponse.json({ error: "议题不存在" }, { status: 404 });
    }
    if (!poll.open) {
      return NextResponse.json({ error: "该议题已结束投票" }, { status: 403 });
    }
    if (!poll.options.some((o) => o.value === value)) {
      return NextResponse.json({ error: "选项无效" }, { status: 400 });
    }
    if (!validVoterId(voterId)) {
      return NextResponse.json({ error: "投票标识无效，请刷新页面重试" }, { status: 400 });
    }

    await prisma.pollVote.upsert({
      where: { pollKey_voterId: { pollKey: key, voterId } },
      create: { pollKey: key, voterId, value },
      update: { value },
    });

    const grouped = await prisma.pollVote.groupBy({
      by: ["value"],
      where: { pollKey: key },
      _count: { _all: true },
    });
    const counts: Record<string, number> = {};
    for (const row of grouped) counts[row.value] = row._count._all;
    const total = grouped.reduce((sum, row) => sum + row._count._all, 0);

    return NextResponse.json({ ok: true, counts, total, myVote: value });
  } catch (error) {
    console.error("投票失败", error);
    return NextResponse.json({ error: "投票失败，请稍后再试" }, { status: 500 });
  }
}
