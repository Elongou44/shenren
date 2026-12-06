import { getFrozenHeroes } from "@/lib/frozen-list";
import HeroFeed from "@/components/HeroFeed";
import HomeBanner from "@/components/HomeBanner";
import { prisma } from "@/lib/db";
import { getHeroList } from "@/lib/hero-list";

export const dynamic = "force-dynamic";

export default async function Home({
  searchParams,
}: {
  searchParams: { board?: string; sort?: string; q?: string };
}) {
  // 列表状态（热瓜榜/超神榜/总榜/排序/搜索）来自 URL，使详情页返回、浏览器后退都能恢复到原榜单
  const initialBoard: "red" | "black" | "all" =
    searchParams?.board === "red" ? "red" : searchParams?.board === "all" ? "all" : "black";
  const initialSort: "hot" | "time" | "net" =
    searchParams?.sort === "hot" || searchParams?.sort === "net" ? searchParams.sort : "time";
  const initialQ = (searchParams?.q || "").slice(0, 80);

  // 首屏所需数据全部在服务端并行取好，随 HTML 一起到达，
  // 避免客户端 hydration 后再发请求造成"加载中"空白。
  // 今日新增（按自然日：当天 0 点起；服务器时区 GMT+8）
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  // 角标上的日期标签（服务端算好传给客户端，避免 hydration 不一致）：如 "11/26"
  const todayLabel = `${todayStart.getMonth() + 1}/${todayStart.getDate()}`;
  const [heroCount, commentCount, tagCount, heroNew, commentNew, tagNew, heroList, frozenItems] = await Promise.all([
    // 收录数按实际上榜口径：排除未通过审核与冻结中的神人（冻结的移至冻结区展示）
    prisma.hero.count(),
    prisma.comment.count(),
    prisma.tag.count(),
    prisma.hero.count({ where: { createdAt: { gte: todayStart } } }),
    prisma.comment.count({ where: { createdAt: { gte: todayStart } } }),
    prisma.tag.count({ where: { createdAt: { gte: todayStart } } }),
    getHeroList({ sort: initialSort, board: initialBoard, q: initialQ, limit: 12 }),
    getFrozenHeroes(),
  ]);

  return (
    <div>
      <HomeBanner heroCount={heroCount} commentCount={commentCount} tagCount={tagCount} heroNew={heroNew} commentNew={commentNew} tagNew={tagNew} todayLabel={todayLabel} />
      <div className="max-w-6xl mx-auto px-4 py-10">
        <HeroFeed
          initialList={heroList}
          initialBoard={initialBoard}
          initialSort={initialSort}
          initialQ={initialQ}
          initialFrozen={frozenItems}
        />
      </div>
    </div>
  );
}
