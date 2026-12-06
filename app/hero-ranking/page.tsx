import type { Metadata } from "next";
import { cookies } from "next/headers";
import HeroRankingBoard from "@/components/HeroRankingBoard";

export async function generateMetadata(): Promise<Metadata> {
  if (cookies().get("sz_lang")?.value === "en") {
    return {
      title: "Hero Rankings - Legend Rivals",
      description: "Live Marvel Rivals hero win rates, ban rates, pick rates and community comments. Data from a third-party source.",
    };
  }
  return {
    title: "英雄排行榜 - 神人争锋",
    description: "漫威争锋英雄胜率榜、Ban率榜、登场率与玩家吐槽，数据来自第三方网站",
  };
}

export default function HeroRankingPage() {
  return <HeroRankingBoard />;
}
