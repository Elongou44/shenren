import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { RegisterForm } from "@/components/AuthForms";

export default async function RegisterPage() {
  // 已有登录态时直接回首页，不再展示注册表单
  const user = await getCurrentUser();
  if (user) redirect("/");
  return <RegisterForm />;
}
