import type { Metadata } from "next";
import { cookies } from "next/headers";
import CreateHeroForm from "@/components/CreateHeroForm";

export async function generateMetadata(): Promise<Metadata> {
  if (cookies().get("sz_lang")?.value === "en") {
    return { title: "Publish a Legend - Legend Rivals", description: "Spot someone legendary? Put them on the board" };
  }
  return { title: "发布神人 - 神人争锋", description: "遇到神人了？把 TA 挂上榜" };
}

export default function CreatePage() {
  return <CreateHeroForm />;
}
