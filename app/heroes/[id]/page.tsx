import type { Metadata } from "next";
import HeroDetail from "@/components/HeroDetail";
import type { Hero } from "@/components/detail/types";
import { prisma } from "@/lib/db";
import { SITE_URL, SITE_NAME_ZH, absoluteUrl } from "@/lib/site";
import { getNetRank } from "@/lib/net-rank";

/** 详情页数据：服务端查询，构造游客视角的公开数据（与 /api/heroes/[id] 口径一致），供首屏 SSR 与 SEO */
async function getPublicHero(id: string): Promise<Hero | null> {
  try {
    const hero = await prisma.hero.findUnique({
      where: { id },
      include: {
        creator: { select: { username: true, isAdmin: true } },
        tags: { include: { votes: true }, orderBy: { createdAt: "asc" } },
        votes: true,
        _count: { select: { comments: true } },
      },
    });
    if (!hero) return null;

    const likes = hero.votes.filter((v) => v.value === 1).length;
    const dislikes = hero.votes.filter((v) => v.value === -1).length;
    const activeTags = hero.tags.filter((t) => t.votes.length > 0);
    let introImages: string[] = [];
    try { introImages = JSON.parse(hero.introImages); } catch { /* 空 */ }
    const { netRank, netTotal } = await getNetRank(hero.id, hero.board);

    return {
      id: hero.id,
      nickname: hero.nickname,
      board: hero.board as "red" | "black",
      creatorName: hero.revealCreator ? hero.creator.username : null,
      creatorIsAdmin: hero.revealCreator ? hero.creator.isAdmin : false,
      createdAt: hero.createdAt.toISOString(),
      intro: hero.intro,
      introImages,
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
      tags: activeTags
        .map((t) => ({ id: t.id, name: t.name, votes: t.votes.length }))
        .sort((a, b) => b.votes - a.votes),
      myVote: 0,
      isOwner: false,
      isCreator: false,
      myTagCount: 0,
      hasInteraction: hero.votes.length + activeTags.length + hero._count.comments > 0,
    };
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: { params: { id: string } }): Promise<Metadata> {
  const hero = await getPublicHero(params.id);
  if (!hero) {
    return { title: "内容不存在", robots: { index: false, follow: false } };
  }
  const desc = (hero.intro || hero.tags.map((t) => t.name).join("、") || `${hero.board === "red" ? "超神榜" : "热瓜榜"}抽象神人`).slice(0, 120);
  const title = hero.nickname;
  const canonical = `/heroes/${hero.id}`;
  return {
    metadataBase: new URL(SITE_URL),
    title,
    description: desc,
    alternates: { canonical },
    openGraph: {
      type: "article", siteName: SITE_NAME_ZH, locale: "zh_CN",
      url: absoluteUrl(canonical), title, description: desc,
    },
    twitter: { card: "summary", title, description: desc },
    robots: { index: true, follow: true },
  };
}

export default async function HeroPage({
  params,
  searchParams,
}: {
  params: { id: string };
  searchParams: { from?: string };
}) {
  let raw = "";
  try {
    raw = searchParams?.from ? decodeURIComponent(searchParams.from) : "";
  } catch { /* 非法编码回退首页 */ }
  const backUrl = raw.startsWith("/") && !raw.startsWith("//") ? raw : "/";
  const hero = await getPublicHero(params.id);

  const jsonLd = hero
    ? {
        "@context": "https://schema.org",
        "@type": "WebPage",
        name: `${hero.nickname} - ${SITE_NAME_ZH}`,
        description: hero.intro || `漫威争锋${hero.board === "red" ? "超神榜" : "热瓜榜"}神人：${hero.nickname}`,
        url: absoluteUrl(`/heroes/${hero.id}`),
        siteName: SITE_NAME_ZH,
      }
    : null;

  return (
    <>
      {jsonLd && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      )}
      <HeroDetail heroId={params.id} backUrl={backUrl} initialHero={hero} />
    </>
  );
}
