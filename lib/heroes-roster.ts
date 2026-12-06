/**
 * 漫威争锋（Marvel Rivals）英雄清单 · Season 11（2026-11）
 * 英雄中文名统一采用国服通行译名；共 55 名可玩英雄。
 * 新赛季更新英雄时，只需在这里增删条目即可（id 用英文短名，保持稳定）。
 *
 * role: vanguard(捍卫者/T) | duelist(决斗家/C) | strategist(策略家/奶)
 * 死侍拆为三项分入三大定位：T侍(捍卫者)、C侍(决斗家)、奶侍(策略家)，不单开 hybrid。
 * short: 色块上显示的中文简称（1-2 字，跟随通行译名）
 * color: 主题色（十六进制），用于本地色块，无外链图片
 */
export type HeroRole = "vanguard" | "duelist" | "strategist";

export type RosterHero = {
  id: string;      // 英文短名，稳定不变，作为投票外键
  name: string;    // 中文名（国服通行译名）
  short: string;   // 色块简称
  role: HeroRole;
  color: string;   // 主题色
};

export const ROLE_META: Record<HeroRole, { label: string; color: string; text: string }> = {
  vanguard:   { label: "捍卫者", color: "#E62429", text: "text-white" },
  duelist:    { label: "决斗家", color: "#1D4ED8", text: "text-white" },
  strategist: { label: "策略家", color: "#16A34A", text: "text-white" },
};

export const HERO_ROSTER: RosterHero[] = [
  // ===== 捍卫者 Vanguard (15) =====
  { id: "angela",          name: "安吉拉",       short: "安",   role: "vanguard",   color: "#7C3AED" },
  { id: "deadpool",        name: "T侍",          short: "T侍",  role: "vanguard",   color: "#DC2626" },
  { id: "captain-america",  name: "美国队长",     short: "美队", role: "vanguard",   color: "#1D4ED8" },
  { id: "devil-dinosaur",   name: "恶魔恐龙",     short: "恐龙", role: "vanguard",   color: "#B45309" },
  { id: "doctor-strange",   name: "奇异博士",     short: "奇异", role: "vanguard",   color: "#DC2626" },
  { id: "emma-frost",       name: "白皇后",       short: "白后", role: "vanguard",   color: "#94A3B8" },
  { id: "groot",            name: "格鲁特",       short: "树",   role: "vanguard",   color: "#16A34A" },
  { id: "hulk",             name: "绿巨人",       short: "绿巨", role: "vanguard",   color: "#15803D" },
  { id: "magneto",          name: "万磁王",       short: "万磁", role: "vanguard",   color: "#B91C1C" },
  { id: "peni-parker",      name: "潘妮·帕克",     short: "潘妮", role: "vanguard",   color: "#CA8A04" },
  { id: "rogue",            name: "小淘气",       short: "淘气", role: "vanguard",   color: "#7C3AED" },
  { id: "the-hood",         name: "红兜帽",       short: "兜帽", role: "vanguard",   color: "#4C1D95" },
  { id: "the-thing",        name: "石头人",       short: "石头", role: "vanguard",   color: "#0EA5E9" },
  { id: "thor",             name: "雷神",         short: "雷神", role: "vanguard",   color: "#0891B2" },
  { id: "venom",            name: "毒液",         short: "毒液", role: "vanguard",   color: "#1F2937" },

  // ===== 决斗家 Duelist (28) =====
  { id: "black-cat",        name: "黑猫",         short: "黑猫", role: "duelist",    color: "#18181B" },
  { id: "deadpool-c",       name: "C侍",          short: "C侍",  role: "duelist",    color: "#DC2626" },
  { id: "black-panther",    name: "黑豹",         short: "黑豹", role: "duelist",    color: "#3F3F46" },
  { id: "black-widow",      name: "黑寡妇",       short: "寡妇", role: "duelist",    color: "#DC2626" },
  { id: "blade",            name: "刀锋战士",     short: "刀锋", role: "duelist",    color: "#B91C1C" },
  { id: "cyclops",          name: "雷光眼",       short: "雷光", role: "duelist",    color: "#EAB308" },
  { id: "daredevil",        name: "夜魔侠",       short: "夜魔", role: "duelist",    color: "#B91C1C" },
  { id: "elsa-bloodstone",  name: "艾尔莎·血石",   short: "艾尔莎", role: "duelist", color: "#C2410C" },
  { id: "gorr",             name: "屠神者格尔",   short: "格尔", role: "duelist",    color: "#6D28D9" },
  { id: "hawkeye",          name: "鹰眼",         short: "鹰眼", role: "duelist",    color: "#854D0E" },
  { id: "hela",             name: "海拉",         short: "海拉", role: "duelist",    color: "#059669" },
  { id: "human-torch",      name: "霹雳火",       short: "火人", role: "duelist",    color: "#EA580C" },
  { id: "iron-fist",        name: "铁拳",         short: "铁拳", role: "duelist",    color: "#F59E0B" },
  { id: "iron-man",         name: "钢铁侠",       short: "钢",   role: "duelist",    color: "#DC2626" },
  { id: "magik",            name: "魔剑客",       short: "魔剑", role: "duelist",    color: "#7E22CE" },
  { id: "mister-fantastic", name: "神奇先生",     short: "神奇", role: "duelist",    color: "#2563EB" },
  { id: "moon-knight",      name: "月光骑士",     short: "月骑", role: "duelist",    color: "#A16207" },
  { id: "namor",            name: "纳摩",         short: "纳摩", role: "duelist",    color: "#0891B2" },
  { id: "phoenix",          name: "凤凰女",       short: "凤凰", role: "duelist",    color: "#DC2626" },
  { id: "psylocke",         name: "灵蝶",         short: "灵蝶", role: "duelist",    color: "#7C3AED" },
  { id: "scarlet-witch",    name: "猩红女巫",     short: "猩红", role: "duelist",    color: "#DC2626" },
  { id: "spider-man",       name: "蜘蛛侠",       short: "蛛",   role: "duelist",    color: "#DC2626" },
  { id: "squirrel-girl",    name: "松鼠女",       short: "松鼠", role: "duelist",    color: "#A16207" },
  { id: "star-lord",        name: "星爵",         short: "星爵", role: "duelist",    color: "#7C3AED" },
  { id: "storm",            name: "暴风女",       short: "暴风", role: "duelist",    color: "#6366F1" },
  { id: "the-punisher",     name: "惩罚者",       short: "惩罚", role: "duelist",    color: "#3F3F46" },
  { id: "winter-soldier",   name: "冬日战士",     short: "冬战", role: "duelist",    color: "#71717A" },
  { id: "wolverine",        name: "金刚狼",       short: "狼",   role: "duelist",    color: "#EAB308" },

  // ===== 策略家 Strategist (14) =====
  { id: "adam-warlock",     name: "亚当术士",     short: "亚当", role: "strategist", color: "#EAB308" },
  { id: "deadpool-s",       name: "奶侍",         short: "奶侍", role: "strategist", color: "#DC2626" },
  { id: "cloak-and-dagger", name: "斗篷与匕首",   short: "斗匕", role: "strategist", color: "#7C3AED" },
  { id: "gambit",           name: "牌皇",         short: "牌皇", role: "strategist", color: "#DC2626" },
  { id: "invisible-woman",  name: "隐形女",       short: "隐形", role: "strategist", color: "#6366F1" },
  { id: "jeff-land-shark",  name: "陆行鲨杰夫",   short: "杰夫", role: "strategist", color: "#0EA5E9" },
  { id: "jubilee",          name: "李千欢",       short: "千欢", role: "strategist", color: "#F59E0B" },
  { id: "loki",             name: "洛基",         short: "洛基", role: "strategist", color: "#15803D" },
  { id: "luna-snow",        name: "冰月花雪",     short: "冰月", role: "strategist", color: "#E0F2FE" },
  { id: "mantis",           name: "曼蒂斯",       short: "曼蒂", role: "strategist", color: "#16A34A" },
  { id: "nightcrawler",     name: "夜行者",       short: "夜行", role: "strategist", color: "#6D28D9" },
  { id: "rocket-raccoon",   name: "火箭浣熊",     short: "火箭", role: "strategist", color: "#C2410C" },
  { id: "ultron",           name: "奥创",         short: "奥创", role: "strategist", color: "#DC2626" },
  { id: "white-fox",        name: "白狐",         short: "白狐", role: "strategist", color: "#DB2777" },
];

/** 英雄 id → 英雄信息 的映射，便于接口按 id 校验 */
export const HERO_BY_ID = new Map(HERO_ROSTER.map((h) => [h.id, h]));

/** 校验英雄 id 是否合法 */
export function isValidHeroId(id: string): boolean {
  return HERO_BY_ID.has(id);
}
