import type { Metadata } from "next";
import { cookies } from "next/headers";
import ThanksWall from "@/components/ThanksWall";

export async function generateMetadata(): Promise<Metadata> {
  if (cookies().get("sz_lang")?.value === "en") {
    return { title: "Wall of Thanks - Legend Rivals", description: "Thanks to every legend supporting this site" };
  }
  return { title: "感谢墙 - 神人争锋", description: "感谢每一位支持本站运营的神人" };
}

export default function ThanksPage() {
  return <ThanksWall />;
}
