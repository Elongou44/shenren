import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  getRankingData,
  DISPLAY_SEASON,
  RAW_SEASON,
  RANK_GROUPS,
  BAN_RANKS,
} from "@/lib/rivalsheroes";

/**
 * GET /api/hero-ranking —— 英雄排行榜（第三方数据源，服务端缓存）+ 各英雄吐槽数。
 * 同时返回胜率榜（heroes）与 Ban 率榜（banHeroes），两榜同源、英雄一一对应、共用吐槽。
 * 数据来源与署名信息一并返回，前端必须展示署名。
 */
export async function GET(_req: NextRequest) {
  try {
    const { data, ban, matrix, stale } = await getRankingData();

    // 聚合每个英雄的吐槽数（一次 groupBy，避免 N+1）
    const counts = await prisma.heroRankingComment.groupBy({
      by: ["heroKey"],
      _count: { _all: true },
    });
    const countMap: Record<string, number> = {};
    for (const c of counts) countMap[c.heroKey] = c._count._all;

    const heroes = data.heroes.map((h) => ({
      hero_id: h.hero_id,
      name: h.name,
      short_name: h.short_name,
      tier: h.tier,
      rank: h.rank,
      winrate: h.winrate,
      pick_rate: h.pick_rate,
      matches: h.matches,
      commentCount: countMap[h.short_name] || 0,
    }));

    // Ban 榜与胜率榜同源，直接附带胜率/登场率/场次，供 ban 榜行同时展示
    const winByKey = new Map(data.heroes.map((h) => [h.short_name, h]));
    const banHeroes = ban.heroes.map((h) => {
      const win = winByKey.get(h.short_name);
      return {
        hero_id: h.hero_id,
        name: h.name,
        short_name: h.short_name,
        tier: h.tier,
        rank: h.rank,
        ban_rate: h.ban_rate,
        bans: h.bans,
        winrate: win?.winrate ?? 0,
        pick_rate: win?.pick_rate ?? 0,
        matches: win?.matches ?? 0,
        commentCount: countMap[h.short_name] || 0,
      };
    });

    return NextResponse.json({
      ok: true,
      heroes,
      banHeroes,
      totalMatches: data.total_matches,
      banMatches: ban.ban_matches,
      season: DISPLAY_SEASON,        // 对外统一 S11（数据源内部 season=22）
      rawSeason: RAW_SEASON,         // 原始内部赛季号，仅供追溯
      generatedAt: data.generated_at,
      banGeneratedAt: ban.generated_at,
      stale,
      banStale: stale,
      // 按段位原始计数矩阵，前端据此实时切换模式/段位（复刻官网口径）
      matrix,
      rankGroups: RANK_GROUPS,
      banRanks: BAN_RANKS,
      attribution: {
        name: "第三方网站",
        url: "",
      },
    });
  } catch (error) {
    console.error("获取英雄榜失败", error);
    return NextResponse.json(
      { ok: false, error: "数据源暂时不可用，请稍后再试" },
      { status: 502 }
    );
  }
}
