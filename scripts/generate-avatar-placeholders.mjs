#!/usr/bin/env node
/**
 * 生成占位头像（首字 + 底色），用于替换仓库自带的示例英雄图。
 *
 * 用法：
 *   node scripts/generate-avatar-placeholders.mjs            # 输出到 public/hero-avatars-placeholder/
 *   node scripts/generate-avatar-placeholders.mjs --out=xxx  # 自定义输出目录
 *
 * 生成的 SVG 与 lib/heroes-roster.ts 中的 id 一一对应，改完名单后重跑即可。
 */
import { readFileSync, mkdirSync, writeFileSync } from "fs";
import { dirname, resolve } from "path";
import { fileURLToPath } from "url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const arg = process.argv.find((a) => a.startsWith("--out="));
const outDir = resolve(root, arg ? arg.slice(6) : "public/hero-avatars-placeholder");

const roster = readFileSync(resolve(root, "lib/heroes-roster.ts"), "utf8");
const blocks = roster.match(/\{[^{}]*id:\s*"[^"]+"[^{}]*\}/g) || [];

const items = blocks
  .map((block) => {
    const id = block.match(/id:\s*"([^"]+)"/)?.[1];
    const name = block.match(/name:\s*"([^"]+)"/)?.[1];
    const color = block.match(/color:\s*"(#[0-9a-fA-F]{3,8})"/)?.[1];
    return id && name ? { id, name, color: color || "#E62429" } : null;
  })
  .filter(Boolean);

if (!items.length) {
  console.error("未从 lib/heroes-roster.ts 解析到条目，请检查文件结构是否变化");
  process.exit(1);
}

mkdirSync(outDir, { recursive: true });

const escape = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

for (const { id, name, color } of items) {
  // 中文取首字，英文取首字母；长度不同时字号微调，避免溢出
  const initial = escape(name.trim().charAt(0).toUpperCase());
  const fontSize = /[\u4e00-\u9fa5]/.test(initial) ? 64 : 76;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128" role="img" aria-label="${escape(name)}">
  <rect width="128" height="128" rx="16" fill="${color}"/>
  <text x="64" y="50%" dy="0.35em" text-anchor="middle" fill="#fff" font-family="system-ui, sans-serif" font-size="${fontSize}" font-weight="700">${initial}</text>
</svg>
`;
  writeFileSync(resolve(outDir, `${id}.svg`), svg, "utf8");
}

console.log(`已生成 ${items.length} 个占位头像 -> ${outDir}`);
