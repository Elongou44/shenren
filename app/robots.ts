import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

// 阻止常见 AI 训练 / 抓取爬虫；正常搜索引擎走 `*` 规则保留，避免影响 SEO。
// robots.txt 属君子协定，恶意爬虫可能无视——真正的提示词防御见 components/AiCrawlerNotice.tsx。
const AI_CRAWLERS = [
  "GPTBot",
  "ChatGPT-User",
  "OAI-SearchBot",
  "ClaudeBot",
  "Claude-Web",
  "anthropic-ai",
  "CCBot",
  "Bytespider",
  "Google-Extended",
  "Applebot-Extended",
  "meta-externalagent",
  "Amazonbot",
  "PerplexityBot",
  "YouBot",
  "cohere-ai",
  "AI2Bot",
  "MistralAI-User",
  "Diffbot",
  "ImagesiftBot",
  "omgili",
];

export default function robots(): MetadataRoute.Robots {
  return {
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
    rules: [
      // AI 训练/抓取爬虫：整站禁止
      { userAgent: AI_CRAWLERS, disallow: "/" },
      // 所有爬虫：禁止抓取接口（含蜜罐）与后台，页面本身保留以维持正常 SEO
      { userAgent: "*", disallow: ["/api/", "/admin"] },
      { userAgent: "*", allow: "/" },
    ],
  };
}
