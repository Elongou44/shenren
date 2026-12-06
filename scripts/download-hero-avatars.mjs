#!/usr/bin/env node
/**
 * 下载 rivalsheroes.com 英雄头像到本地 public/hero-avatars/，按本站 HERO_ROSTER 的 id 命名。
 *
 * 用法：node scripts/download-hero-avatars.mjs
 * 元数据：https://www.rivalsheroes.com/heroes/stats 页面内嵌 flight data（id/slug/role/image）
 * 头像：  站内 /hero-icons/{slug}.webp（→ www 域名）；外链 http(s) 直取（如 nightcrawler）
 * 条款：展示须署名 rivalsheroes.com（英雄榜已署名）；请求带合规 UA。
 *
 * 命名对齐：slug/role → 本站 id（与 lib/rivalsheroes.ts 的 toRosterId 一致）。
 *           死侍三个分身共用 slug=deadpool，落一份 deadpool.webp，前端按 roster id 复用。
 * 幂等：可重复运行，覆盖同名文件即可更新头像；单张失败保留旧文件。
 */
import { mkdir, writeFile, stat } from "node:fs/promises";
import path from "node:path";

const PAGE_URL = "https://www.rivalsheroes.com/heroes/stats";
const SITE = "https://www.rivalsheroes.com";
const OUT_DIR = path.resolve("public/hero-avatars");
const UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131 Safari/537.36";

function toRosterId(slug, role) {
  if (slug === "deadpool") {
    if (role === "Vanguard") return "deadpool";
    if (role === "Duelist") return "deadpool-c";
    return "deadpool-s";
  }
  if (slug === "jeff-the-land-shark") return "jeff-land-shark";
  return slug;
}

function resolveImage(image) {
  if (/^https?:\/\//.test(image)) return image;
  return SITE + image; // /hero-icons/xxx.webp?v=...
}

async function main() {
  const res = await fetch(PAGE_URL, { headers: { "User-Agent": UA, Accept: "text/html" } });
  if (!res.ok) throw new Error(`页面返回 ${res.status}`);
  const html = (await res.text()).replace(/\\"/g, '"');
  const pat = /"id":(\d+),"name":"([^"]*)","slug":"([^"]*)","role":"([^"]*)","image":"([^"]*)"/g;
  const heroes = [];
  let m;
  while ((m = pat.exec(html)) !== null) {
    heroes.push({ id: Number(m[1]), slug: m[3], role: m[4], image: m[5] });
  }
  if (heroes.length < 50) throw new Error(`元数据解析异常（${heroes.length} 条）`);

  await mkdir(OUT_DIR, { recursive: true });

  const seen = new Set();
  let ok = 0, fail = 0, dup = 0;
  const keys = [];
  for (const h of heroes) {
    const key = toRosterId(h.slug, h.role);
    if (seen.has(key)) { dup++; continue; } // 死侍三个分身共用一张
    seen.add(key);
    const url = resolveImage(h.image);
    try {
      const imgRes = await fetch(url, { headers: { "User-Agent": UA, Accept: "image/webp,image/*" } });
      if (!imgRes.ok) throw new Error(`HTTP ${imgRes.status}`);
      const buf = Buffer.from(await imgRes.arrayBuffer());
      if (buf.length < 1000) throw new Error(`图片过小 ${buf.length}B`);
      await writeFile(path.join(OUT_DIR, `${key}.webp`), buf);
      keys.push(key);
      ok++;
    } catch (e) {
      // 下载失败：保留旧文件（若存在），不删除
      const old = path.join(OUT_DIR, `${key}.webp`);
      let kept = false;
      try { await stat(old); kept = true; } catch {}
      fail++;
      console.warn(`✗ ${key} (${url}): ${e.message}${kept ? ' [保留旧文件]' : ''}`);
    }
  }
  keys.sort();
  await writeFile(path.join(OUT_DIR, "keys.json"), JSON.stringify(keys, null, 2) + "\n");
  console.log(`\n完成：${ok} 张头像 → ${OUT_DIR}；跳过重复 ${dup}；失败 ${fail}；keys.json 记录 ${keys.length} 个 key`);
  if (fail > 0) process.exitCode = 1;
}

main().catch((e) => { console.error(e); process.exit(1); });
