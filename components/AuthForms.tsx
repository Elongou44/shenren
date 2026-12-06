"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n";

export function LoginForm() {
  const router = useRouter();
  const { t } = useI18n();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const d = await res.json();
      setLoading(false);
      if (d.ok) {
        window.dispatchEvent(new Event("auth-changed"));
        router.push("/");
        router.refresh();
      } else {
        setError(d.error);
      }
    } catch {
      setLoading(false);
      setError(t("网络错误，请稍后重试"));
    }
  }

  return (
    <AuthShell title={t("登录")} subtitle={t("欢迎回来，神人")}>
      <form onSubmit={submit} className="space-y-4">
        <Field label={t("用户名")} value={username} onChange={setUsername} placeholder={t("你的用户名")} />
        <Field label={t("密码")} value={password} onChange={setPassword} placeholder={t("密码")} type="password" />
        {error && <p className="text-marvel-red font-bold">{t(error)}</p>}
        <button type="submit" disabled={loading} className="btn-comic w-full bg-marvel-red text-white py-3 text-lg">
          {loading ? t("登录中...") : t("登录")}
        </button>
      </form>
      <p className="mt-4 text-center text-sm">
        {t("还没账号？")}<Link href="/register" className="text-marvel-blue font-bold hover:underline">{t("立即注册")}</Link>
      </p>
    </AuthShell>
  );
}

export function RegisterForm() {
  const router = useRouter();
  const { t } = useI18n();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const d = await res.json();
      setLoading(false);
      if (d.ok) {
        window.dispatchEvent(new Event("auth-changed"));
        router.push("/");
        router.refresh();
      } else {
        setError(d.error);
      }
    } catch {
      setLoading(false);
      setError(t("网络错误，请稍后重试"));
    }
  }

  return (
    <AuthShell title={t("注册")} subtitle={t("加入神人的行列")}>
      <form onSubmit={submit} className="space-y-4">
        <Field label={t("用户名")} value={username} onChange={setUsername} placeholder={t("1-20字符，注册后不可重复")} />
        <Field label={t("密码")} value={password} onChange={setPassword} placeholder={t("设个密码")} type="password" />
        {error && <p className="text-marvel-red font-bold">{t(error)}</p>}
        <div className="bg-yellow-50 border-2 border-marvel-yellow px-3 py-2 text-sm">
          <p className="font-comic font-bold text-marvel-red">{t("⚠️ 请务必记住账号和密码！")}</p>
          <p className="text-gray-600 mt-0.5">{t("本站没有找回密码功能，忘了就麻烦了——建议现在就记到备忘录里。")}</p>
        </div>
        <button type="submit" disabled={loading} className="btn-comic w-full bg-marvel-yellow py-3 text-lg">
          {loading ? t("注册中...") : t("注册")}
        </button>
      </form>
      <p className="mt-4 text-center text-sm">
        {t("已有账号？")}<Link href="/login" className="text-marvel-blue font-bold hover:underline">{t("去登录")}</Link>
      </p>
    </AuthShell>
  );
}

function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <div className="card-comic card-hero p-8 animate-pop">
        <div className="energy-topline" />
        <h1 className="font-comic text-4xl text-marvel-red comic-title text-center mb-1">{title}</h1>
        <p className="text-center text-gray-700 font-bold mb-6">{subtitle}</p>
        {children}
      </div>
    </div>
  );
}

function Field({ label, value, onChange, placeholder, type = "text" }: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
}) {
  return (
    <div>
      <label className="block font-bold mb-1">{label}</label>
      <input type={type} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder}
        className="w-full px-3 py-2 border-2 border-black rounded-sm focus:outline-none focus:ring-2 focus:ring-marvel-red" />
    </div>
  );
}
