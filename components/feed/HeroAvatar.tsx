"use client";

/**
 * 神人头像徽章：16×16 像素网格绘制的原创超级英雄头像（纯 SVG，无图片依赖）。
 * 面具样式 / 配色 / 眼型 / 头饰 / 额饰 / 背景装饰全部由昵称 hash 决定：
 * 同一人永远是同一张像素脸，不同人几乎不撞脸，风格统一为"像素超级英雄"。
 * 配色与造型均为原创，不对应任何受版权保护的官方角色。
 */

type Board = "red" | "black";

const G = 16;

function hashSeed(s: string): number {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

// 英雄主色 / 暗部 / 点缀：原创配色，致敬超级英雄气质但不对应任何官方角色
const HEROES = [
  { main: "#e62429", dark: "#8b0f14", trim: "#ffd400" }, // 赤红
  { main: "#2563eb", dark: "#1e3a8a", trim: "#ffffff" }, // 钴蓝
  { main: "#7c3aed", dark: "#4c1d95", trim: "#ffd400" }, // 霓紫
  { main: "#059669", dark: "#065f46", trim: "#ffffff" }, // 翠绿
  { main: "#262626", dark: "#000000", trim: "#e62429" }, // 暗夜
  { main: "#f59e0b", dark: "#92400e", trim: "#111827" }, // 鎏金
  { main: "#0891b2", dark: "#0e7490", trim: "#ffffff" }, // 冰青
  { main: "#db2777", dark: "#9d174d", trim: "#ffd400" }, // 品红
];

export default function HeroAvatar({
  name,
  board,
  size = 64,
}: {
  name: string;
  board: Board;
  size?: number;
}) {
  const h = hashSeed(name || "hero");
  const hero = HEROES[(h >>> 2) % HEROES.length];
  const maskStyle = (h >>> 6) % 4;
  const eyeStyle = (h >>> 10) % 4;
  const helmStyle = (h >>> 14) % 4;
  const emblemStyle = (h >>> 18) % 4;

  const skin = board === "red" ? "#ffcaa8" : "#d8c8f0";
  const bg = board === "red" ? "#7a0f12" : "#160e28";
  const bgSpark = board === "red" ? "#ffd400" : "#a78bfa";

  // 像素网格：0=背景（由底层 rect 提供），1~7 为调色板索引
  const g = Array.from({ length: G }, () => Array<number>(G).fill(0));
  const put = (x: number, y: number, v: number) => {
    if (x >= 0 && x < G && y >= 0 && y < G) g[y][x] = v;
  };
  const box = (x0: number, y0: number, x1: number, y1: number, v: number) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(x, y, v);
  };

  // 背景像素装饰：对角速线 + 对角能量块
  const sparkOffset = (h >>> 22) % 3;
  for (let i = 0; i < G; i++) {
    if ((i + sparkOffset) % 4 === 0) {
      put(i, (i * 3) % G, 7);
      put((i * 5) % G, i, 7);
    }
  }
  box(0, 0, 1, 1, 7);
  box(14, 14, 15, 15, 7);

  // 面部轮廓（像素化圆脸）：每行 [y, 左边界, 右边界]
  const faceRows: [number, number, number][] = [
    [3, 5, 10], [4, 4, 11], [5, 3, 12], [6, 2, 13], [7, 2, 13],
    [8, 2, 13], [9, 2, 13], [10, 3, 12], [11, 4, 11], [12, 5, 10],
  ];
  for (const [y, x0, x1] of faceRows) {
    let v = 1; // 默认皮肤
    if (maskStyle === 0 || maskStyle === 3) v = 2; // 全脸罩 / 头盔
    else if (maskStyle === 2 && y <= 8) v = 2; // 上半面具
    box(x0, y, x1, y, v);
  }

  // 眼罩款：两块独立眼罩
  if (maskStyle === 1) {
    box(3, 6, 6, 8, 2);
    box(9, 6, 12, 8, 2);
  }

  // 面具暗部：下半脸 + 左右侧影，增加像素立体感
  for (const [y, x0, x1] of faceRows) {
    if (y >= 10) for (let x = x0; x <= x1; x++) if (g[y][x] !== 0) put(x, y, 3);
  }
  for (let y = 5; y <= 9; y++) {
    const row = faceRows[y - 3];
    if (row && row[0] === y) {
      put(row[1], y, 3);
      put(15 - row[1], y, 3);
    }
  }

  // 眼睛：四种像素眼型
  if (eyeStyle === 0) {
    box(4, 6, 5, 7, 4); box(10, 6, 11, 7, 4);
    put(4, 7, 5); put(11, 7, 5);
  } else if (eyeStyle === 1) {
    box(3, 7, 6, 7, 5); box(9, 7, 12, 7, 5);
    put(3, 6, 4); put(12, 6, 4);
  } else if (eyeStyle === 2) {
    box(3, 6, 5, 8, 4); box(10, 6, 12, 8, 4);
    put(4, 7, 5); put(11, 7, 5);
  } else {
    box(3, 7, 6, 7, 4); box(9, 7, 12, 7, 4);
    put(5, 7, 5); put(10, 7, 5);
  }

  // 嘴 / 面甲呼吸栅
  if (maskStyle === 3) {
    box(6, 9, 9, 9, 3);
    box(6, 10, 9, 10, 5);
  } else {
    box(6, 10, 9, 10, 5);
    put(5, 9, 5); put(10, 9, 5);
  }

  // 额饰
  if (emblemStyle === 1) box(7, 4, 8, 5, 6);
  else if (emblemStyle === 2) { put(6, 4, 6); put(9, 4, 6); box(7, 5, 8, 5, 6); }
  else if (emblemStyle === 3) box(6, 4, 9, 4, 6);

  // 头饰：天线 / 双角 / 护额王冠
  if (helmStyle === 1) {
    put(5, 0, 6); put(5, 1, 6); put(5, 2, 2);
    put(10, 0, 6); put(10, 1, 6); put(10, 2, 2);
  } else if (helmStyle === 2) {
    box(2, 1, 4, 2, 6); put(3, 0, 6);
    box(11, 1, 13, 2, 6); put(12, 0, 6);
  } else if (helmStyle === 3) {
    box(4, 2, 11, 3, 6);
    put(7, 1, 6); put(8, 1, 6);
  }

  const palette = [
    bg,           // 0 背景
    skin,         // 1 皮肤
    hero.main,    // 2 面具主色
    hero.dark,    // 3 面具暗部
    "#ffffff",    // 4 眼白
    "#0a0a0a",    // 5 瞳孔 / 线条
    hero.trim,    // 6 点缀
    bgSpark,      // 7 背景装饰点
  ];

  return (
    <svg
      viewBox={`0 0 ${G} ${G}`}
      width={size}
      height={size}
      shapeRendering="crispEdges"
      className="hero-avatar"
      aria-hidden="true"
      focusable="false"
    >
      <rect x={0} y={0} width={G} height={G} fill={bg} />
      {g.flatMap((row, y) =>
        row.map((v, x) =>
          v === 0 ? null : (
            <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={palette[v]} />
          )
        )
      )}
      {/* 像素贴纸硬边框 */}
      <rect x={0.25} y={0.25} width={G - 0.5} height={G - 0.5} fill="none" stroke="#0a0a0a" strokeWidth={0.5} />
    </svg>
  );
}
