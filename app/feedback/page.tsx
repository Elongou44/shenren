import type { Metadata } from "next";
import { cookies } from "next/headers";
import FeedbackBox from "@/components/FeedbackBox";

export async function generateMetadata(): Promise<Metadata> {
  if (cookies().get("sz_lang")?.value === "en") {
    return { title: "Feedback Box - Legend Rivals", description: "Submit suggestions and feedback to the admin (registered users only)" };
  }
  return { title: "意见箱 - 神人争锋", description: "向管理员提交建议与反馈（仅注册用户）" };
}

export default function FeedbackPage() {
  return <FeedbackBox />;
}
