import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { LoginForm } from "@/components/AuthForms";

export default async function LoginPage() {
  // 已有登录态时直接回首页，不再展示登录表单
  const user = await getCurrentUser();
  if (user) redirect("/");
  return <LoginForm />;
}
