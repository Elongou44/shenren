/**
 * 英雄榜数据源：rivalsheroes.com（公开 JSON API，无需 key）。
 *
 * 主数据：https://rivalsheroes.com/api/hero-data/22  （内部 season 22 = 当前 S11）
 * 元数据：https://www.rivalsheroes.com/heroes/stats 页面内嵌 Next.js flight data，
 *         含 hero_id → name/slug/role 字典，用于把官方数值 ID 映射到本站英雄。
 *
 * 统计口径（已与官网表格逐行反推对齐，三率平均误差 < 0.03pp）：
 *  - 排除 rank 0（新手段位样本，官网表格同样不计入）后按段位求和；
 *  - 胜率   = Σwr_wins / Σwr_matches（wr_* 已剔除镜像局）
 *  - 登场率 = Σmatches / (Σ全英雄matches / 6)   // 每局 6 名玩家
 *  - Ban率  = Σbans    / (有 ban 数据的段位局数 × 2)  // 两队各一轮 ban
 *
 * 策略：服务端 6 小时 TTL 缓存 + 失败回退旧缓存；元数据字典单独缓存，避免频繁抓页面。
 */

const API_URL = "https://rivalsheroes.com/api/hero-data/22";
const PAGE_URL = "https://www.rivalsheroes.com/heroes/stats";
const TIER_URL = "https://rivalsheroes.com/heroes/tier-list";
export const RIVALSHEROES_SOURCE_URL = "https://www.rivalsheroes.com";

const TTL_MS = 6 * 60 * 60 * 1000; // 6 小时
const UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131 Safari/537.36";

/** 对外展示赛季（rivalsheroes 内部 season=22 对应官方 S11） */
export const DISPLAY_SEASON = "S11";
export const RAW_SEASON = 22;

/** 本站榜单数据结构（稳定字段，前端与吐槽外键无需改动） */
export type RankingHero = {
  hero_id: number;
  matches: number;
  wins: number;
  winrate: number;   // 0~1
  pick_rate: number; // 0~1
  rank: number;
  name: string;
  short_name: string; // 榜单历史 key， = 吐槽外键 heroKey
  tier: string;       // 社区维护的 Tier（S/A/B/C/D），缺失为空串
  aliases: string[];
  updated_at: string;
};

export type RankingData = {
  generated_at: string;
  total_matches: number;
  min_matches: number;
  heroes: RankingHero[];
  season: number;
  content_updated_at: string | null;
};

export type BanHero = {
  hero_id: number;
  bans: number;
  ban_rate: number; // 0~1
  rank: number;
  name: string;
  short_name: string;
  tier: string;       // 社区维护的 Tier（S/A/B/C/D），缺失为空串
  aliases: string[];
};

export type BanRankingData = {
  generated_at: string;
  ban_matches: number;
  heroes: BanHero[];
};

/**
 * 按段位的原始计数矩阵：前端据此实时切换「竞技/快速游玩 + 段位」，复刻官网口径。
 * cells[heroKey][rank] = [matches, wr_matches, wr_wins, bans]
 * slots[rank] = 该段位全英雄 matches 之和（登场率分母 = slots/6）
 * banMatches[rank] = 该段位含 ban 的对局数（Ban率分母 = banMatches*2，仅黄金以上）
 */
export type RankMatrix = {
  cells: Record<string, Record<string, [number, number, number, number]>>;
  slots: Record<string, number>;
  banMatches: Record<string, number>;
};

/** 官网段位下拉：value → 包含的 API rank 集合。quickplay 单独由 mode 决定。 */
export const RANK_GROUPS: { value: string; ranks: string[] }[] = [
  { value: "all", ranks: ["1", "2", "3", "4", "5", "6", "9", "7", "8"] },
  { value: "bronze", ranks: ["1"] },
  { value: "silver", ranks: ["2"] },
  { value: "gold", ranks: ["3"] },
  { value: "platinum", ranks: ["4"] },
  { value: "bronze-platinum", ranks: ["1", "2", "3", "4"] },
  { value: "diamond", ranks: ["5"] },
  { value: "diamond-plus", ranks: ["5", "6", "9", "7", "8"] },
  { value: "grandmaster", ranks: ["6"] },
  { value: "grandmaster-plus", ranks: ["6", "9", "7", "8"] },
  { value: "celestial", ranks: ["9"] },
  { value: "celestial-plus", ranks: ["9", "7", "8"] },
  { value: "eternity-plus", ranks: ["7", "8"] },
];

/** 有 Ban 数据的段位（黄金及以上），青铜/白银/快速游玩无 Ban */
export const BAN_RANKS = ["3", "4", "5", "6", "9", "7", "8"];

/**
 * rivalsheroes slug/role → 本站 roster id。
 * 死侍三个分身共用 slug=deadpool，按 role 拆分；jeff slug 与本站 id 不同。
 */
function toRosterId(slug: string, role: string): string {
  if (slug === "deadpool") {
    if (role === "Vanguard") return "deadpool";
    if (role === "Duelist") return "deadpool-c";
    return "deadpool-s"; // Strategist
  }
  if (slug === "jeff-the-land-shark") return "jeff-land-shark";
  return slug;
}

/** roster id → 榜单历史 key（吐槽外键 heroKey，保持历史吐槽连续） */
const ROSTER_TO_HEROKEY: Record<string, string> = {
  deadpool: "deadpool-vanguard",
  "deadpool-c": "deadpool-duelist",
  "deadpool-s": "deadpool-strategist",
  "cloak-and-dagger": "cloak-dagger",
};
function toHeroKey(rosterId: string): string {
  return ROSTER_TO_HEROKEY[rosterId] ?? rosterId;
}

type HeroMeta = { name: string; slug: string; heroKey: string; role: string };

let metaCache: { map: Map<number, HeroMeta>; fetchedAt: number } | null = null;
let metaInflight: Promise<Map<number, HeroMeta>> | null = null;

/** 从页面 flight data 提取 hero_id → { name, heroKey, role } 字典 */
async function fetchMetaMap(): Promise<Map<number, HeroMeta>> {
  const res = await fetch(PAGE_URL, {
    headers: { "User-Agent": UA, Accept: "text/html" },
    next: { revalidate: TTL_MS / 1000 },
  } as RequestInit);
  if (!res.ok) throw new Error(`rivalsheroes 页面返回 ${res.status}`);
  const html = (await res.text()).replace(/\\"/g, '"');
  const pat = /"id":(\d+),"name":"([^"]*)","slug":"([^"]*)","role":"([^"]*)","image"/g;
  const map = new Map<number, HeroMeta>();
  let m: RegExpExecArray | null;
  while ((m = pat.exec(html)) !== null) {
    const id = Number(m[1]);
    const name = m[2].replace(/\\u0026/g, "&");
    const rosterId = toRosterId(m[3], m[4]);
    map.set(id, { name, slug: m[3], heroKey: toHeroKey(rosterId), role: m[4] });
  }
  if (map.size < 50) throw new Error(`rivalsheroes 元数据解析异常（仅 ${map.size} 条）`);
  return map;
}

async function getMetaMap(): Promise<Map<number, HeroMeta>> {
  const now = Date.now();
  if (metaCache && now - metaCache.fetchedAt < TTL_MS) return metaCache.map;
  if (!metaInflight) {
    metaInflight = fetchMetaMap()
      .then((map) => {
        metaCache = { map, fetchedAt: Date.now() };
        return map;
      })
      .finally(() => {
        metaInflight = null;
      });
  }
  // 拉取失败时若有旧字典则回退，否则抛出
  try {
    return await metaInflight;
  } catch (err) {
    if (metaCache) return metaCache.map;
    throw err;
  }
}

/** 社区维护的 Tier 字典：键 `${slug}|${name}`，值 S/A/B/C/D。
 *  来源 tier-list 页 JSON-LD ItemList（社区自维护，非胜率推算）。
 *  失败时返回空 Map（降级：榜单 tier 显示为空，不影响数值）。 */
let tierCache: { map: Map<string, string>; fetchedAt: number } | null = null;
let tierInflight: Promise<Map<string, string>> | null = null;

async function fetchTierMap(): Promise<Map<string, string>> {
  const res = await fetch(TIER_URL, {
    headers: { "User-Agent": UA, Accept: "text/html" },
    next: { revalidate: TTL_MS / 1000 },
  } as RequestInit);
  if (!res.ok) throw new Error(`tier-list 页面返回 ${res.status}`);
  const html = await res.text();
  const ldMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  if (!ldMatch) throw new Error("tier-list 未找到 JSON-LD");
  const ld = JSON.parse(ldMatch[1]) as { "@graph"?: unknown[] };
  const graph = Array.isArray(ld["@graph"]) ? ld["@graph"] : [];
  const itemList = graph.find(
    (g): g is { itemListElement: { name: string; url: string }[] } =>
      !!g && typeof g === "object" && (g as { "@type"?: string })["@type"] === "ItemList"
  );
  if (!itemList || !Array.isArray(itemList.itemListElement)) {
    throw new Error("tier-list JSON-LD 未找到 ItemList");
  }
  const map = new Map<string, string>();
  // name 形如 "Peni Parker: S tier, 59.5% win rate"
  const re = /^(.*?): ([SABCD]) tier,/;
  for (const item of itemList.itemListElement) {
    const m = re.exec(item.name || "");
    if (!m) continue;
    const slug = (item.url || "").replace(/\/$/, "").split("/").pop() || "";
    const name = m[1];
    map.set(`${slug}|${name}`, m[2]);
  }
  if (map.size < 50) throw new Error(`tier-list 解析异常（仅 ${map.size} 条）`);
  return map;
}

async function getTierMap(): Promise<Map<string, string>> {
  const now = Date.now();
  if (tierCache && now - tierCache.fetchedAt < TTL_MS) return tierCache.map;
  if (!tierInflight) {
    tierInflight = fetchTierMap()
      .then((map) => {
        tierCache = { map, fetchedAt: Date.now() };
        return map;
      })
      .finally(() => {
        tierInflight = null;
      });
  }
  try {
    return await tierInflight;
  } catch (err) {
    if (tierCache) return tierCache.map;
    console.warn("tier-list 数据源不可用，Tier 降级为空", err);
    return new Map(); // 降级：不影响榜单主数据
  }
}

type ApiHero = {
  hero_id: number;
  matches: number;
  wins: number;
  wr_matches: number;
  wr_wins: number;
  mirror_matches: number;
};
type ApiResp = {
  season: number;
  timestamp: number;
  ban_slots_per_match: number;
  bans: { rank: string; matches: number; bans: { hero_id: number; bans: number }[] }[];
  ban_matches: { rank: string; matches: number }[];
  heroes: { rank: string; heroes: ApiHero[] }[];
};

type Agg = { matches: number; wins: number; wr_matches: number; wr_wins: number; bans: number };

type SourceResult = { data: RankingData; ban: BanRankingData; matrix: RankMatrix };

let cache: (SourceResult & { fetchedAt: number }) | null = null;
let inflight: Promise<SourceResult> | null = null;

async function fetchFromSource(): Promise<SourceResult> {
  const [apiRes, meta, tierMap] = await Promise.all([
    fetch(API_URL, {
      headers: { "User-Agent": UA, Accept: "application/json" },
      next: { revalidate: TTL_MS / 1000 },
    } as RequestInit),
    getMetaMap(),
    getTierMap(),
  ]);
  if (!apiRes.ok) throw new Error(`rivalsheroes API 返回 ${apiRes.status}`);
  const api = (await apiRes.json()) as ApiResp;
  if (!Array.isArray(api.heroes) || api.heroes.length === 0) {
    throw new Error("rivalsheroes API 格式异常");
  }

  // ban 只统计有 ban 数据的段位（cells 里第 4 位 >0 的段位，官网口径）
  const banRanks = new Set<string>();
  for (const g of api.bans) {
    for (const b of g.bans) if (b.bans > 0) banRanks.add(g.rank);
  }
  const banMatchesTotal = api.ban_matches
    .filter((x) => banRanks.has(x.rank))
    .reduce((s, x) => s + x.matches, 0);

  // rank 0 为新手样本，官网表格不计入
  const isCounted = (rank: string) => rank !== "0";

  const agg = new Map<number, Agg>();
  // 矩阵：每个英雄每个段位的原始计数 [matches, wr_matches, wr_wins, bans]，含 rank0（快速游玩）
  const matrix: RankMatrix = { cells: {}, slots: {}, banMatches: {} };
  const getCell = (key: string, rank: string): [number, number, number, number] => {
    const byRank = (matrix.cells[key] ??= {});
    return (byRank[rank] ??= [0, 0, 0, 0]);
  };

  for (const g of api.heroes) {
    const rank = g.rank;
    for (const h of g.heroes) {
      // 段位 slots 分母用全部英雄（含 rank0），与官网一致
      matrix.slots[rank] = (matrix.slots[rank] || 0) + (h.matches || 0);
      const info = meta.get(h.hero_id);
      if (info) {
        const cell = getCell(info.heroKey, rank);
        cell[0] += h.matches || 0;
        cell[1] += h.wr_matches || 0;
        cell[2] += h.wr_wins || 0;
      }
      if (!isCounted(rank)) continue;
      const a = agg.get(h.hero_id) ?? { matches: 0, wins: 0, wr_matches: 0, wr_wins: 0, bans: 0 };
      a.matches += h.matches || 0;
      a.wins += h.wins || 0;
      a.wr_matches += h.wr_matches || 0;
      a.wr_wins += h.wr_wins || 0;
      agg.set(h.hero_id, a);
    }
  }
  for (const g of api.bans) {
    matrix.banMatches[g.rank] = (matrix.banMatches[g.rank] || 0) + (g.matches || 0);
    for (const b of g.bans) {
      const info = meta.get(b.hero_id);
      if (info) getCell(info.heroKey, g.rank)[3] += b.bans || 0;
      if (!isCounted(g.rank)) continue;
      const a = agg.get(b.hero_id) ?? { matches: 0, wins: 0, wr_matches: 0, wr_wins: 0, bans: 0 };
      a.bans += b.bans || 0;
      agg.set(b.hero_id, a);
    }
  }

  const sumMatchesAll = [...agg.values()].reduce((s, a) => s + a.matches, 0);
  const pickDenom = sumMatchesAll / 6;                 // 每局 6 名玩家
  const banDenom = banMatchesTotal * 2;                // 两队各一轮 ban

  const generatedAt = new Date(api.timestamp * 1000).toISOString();
  const ranked: RankingHero[] = [];
  const banHeroes: BanHero[] = [];

  for (const [id, a] of agg) {
    const info = meta.get(id);
    if (!info) continue; // 元数据缺失的英雄不进榜，避免无名行
    const winrate = a.wr_matches > 0 ? a.wr_wins / a.wr_matches : 0;
    const pickRate = pickDenom > 0 ? a.matches / pickDenom : 0;
    const banRate = banDenom > 0 ? a.bans / banDenom : 0;
    // 社区维护 Tier：stats 页与 tier-list 页的 (slug, name) 一致（含死侍三分身）
    const tier = tierMap.get(`${info.slug}|${info.name}`) || "";
    ranked.push({
      hero_id: id,
      matches: a.matches,
      wins: a.wins,
      winrate,
      pick_rate: pickRate,
      rank: 0, // 稍后按胜率赋值
      name: info.name,
      short_name: info.heroKey,
      tier,
      aliases: [],
      updated_at: generatedAt,
    });
    banHeroes.push({
      hero_id: id,
      bans: a.bans,
      ban_rate: banRate,
      rank: 0,
      name: info.name,
      short_name: info.heroKey,
      tier,
      aliases: [],
    });
  }

  // 按主指标排名（与官网一致：胜率榜按胜率、ban 榜按 ban 率）
  ranked.sort((x, y) => y.winrate - x.winrate || y.matches - x.matches);
  ranked.forEach((h, i) => { h.rank = i + 1; });
  banHeroes.sort((x, y) => y.ban_rate - x.ban_rate || y.bans - x.bans);
  banHeroes.forEach((h, i) => { h.rank = i + 1; });

  if (ranked.length < 50) throw new Error(`rivalsheroes 榜单英雄过少（${ranked.length}）`);

  const data: RankingData = {
    generated_at: generatedAt,
    total_matches: sumMatchesAll,
    min_matches: 0,
    heroes: ranked,
    season: api.season,
    content_updated_at: generatedAt,
  };
  const ban: BanRankingData = {
    generated_at: generatedAt,
    ban_matches: banMatchesTotal,
    heroes: banHeroes,
  };
  return { data, ban, matrix };
}

/**
 * 获取双榜数据：命中缓存直接返回；过期刷新，失败回退旧缓存并标记 stale。
 * 并发请求共享 in-flight promise，避免击穿。
 */
export async function getRankingData(): Promise<{ data: RankingData; ban: BanRankingData; matrix: RankMatrix; stale: boolean }> {
  const now = Date.now();
  if (cache && now - cache.fetchedAt < TTL_MS) {
    return { data: cache.data, ban: cache.ban, matrix: cache.matrix, stale: false };
  }
  if (!inflight) {
    inflight = fetchFromSource()
      .then((result) => {
        cache = { ...result, fetchedAt: Date.now() };
        return result;
      })
      .catch((err) => {
        if (cache) return { data: cache.data, ban: cache.ban, matrix: cache.matrix };
        throw err;
      })
      .finally(() => {
        inflight = null;
      });
  }
  const { data, ban, matrix } = await inflight;
  const stale = !cache || Date.now() - cache.fetchedAt >= TTL_MS;
  return { data, ban, matrix, stale };
}
