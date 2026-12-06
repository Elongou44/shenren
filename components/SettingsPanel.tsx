"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n";

type Notification = {
  id: string;
  title: string;
  content: string;
  href?: string | null;
  isRead: boolean;
  createdAt: string;
};
type Stats = { heroCount: number; commentCount: number; unreadCount: number };
type Tab = "profile" | "heroes" | "messages" | "danger";
type MyHero = {
  id: string;
  nickname: string;
  board: string;
  intro: string;
  likes: number;
  dislikes: number;
  comments: number;
  createdAt: string;
};

export default function SettingsPanel() {
  const router = useRouter();
  const { t } = useI18n();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [currentUser, setCurrentUser] = useState("");
  const [myUserId, setMyUserId] = useState("");
  const [stats, setStats] = useState<Stats>({ heroCount: 0, commentCount: 0, unreadCount: 0 });
  const [tab, setTab] = useState<Tab>("profile");
  const [myHeroes, setMyHeroes] = useState<MyHero[]>([]);
  const [heroesLoaded, setHeroesLoaded] = useState(false);

  useEffect(() => {
    fetch("/api/auth/profile").then((r) => r.json()).then((d) => {
      if (d.user) {
        setCurrentUser(d.user.username);
        setMyUserId(d.user.id || "");
        if (d.stats) setStats(d.stats);
      } else router.push("/login");
    });
    fetch("/api/notifications").then((r) => r.json()).then((d) => setNotifications(d.items || []));
  }, [router]);

  function loadHeroes() {
    if (heroesLoaded) return;
    fetch("/api/my-heroes").then((r) => r.json()).then((d) => {
      setMyHeroes(d.items || []);
      setHeroesLoaded(true);
    });
  }

  useEffect(() => { if (tab === "heroes") loadHeroes(); }, [tab]);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    const body: { username?: string; password?: string } = {};
    if (username.trim()) body.username = username.trim();
    if (password) body.password = password;
    if (Object.keys(body).length === 0) { setMsg(t("没有要修改的内容")); return; }
    const res = await fetch("/api/auth/profile", {
      method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
    const d = await res.json();
    if (d.ok) {
      setMsg(t("保存成功"));
      if (d.user?.username) setCurrentUser(d.user.username);
      setUsername(""); setPassword("");
    } else setMsg(d.error);
  }

  async function deleteAccount() {
    if (!window.confirm(t("确定注销账号吗？此操作不可撤销，用户名将永久保留。"))) return;
    const res = await fetch("/api/auth/delete", { method: "DELETE" });
    const d = await res.json();
    if (d.ok) { window.dispatchEvent(new Event("auth-changed")); router.push("/"); }
    else setMsg(d.error);
  }

  async function markRead(id: string) {
    await fetch("/api/notifications", {
      method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }),
    });
    setNotifications((ns) => ns.map((n) => n.id === id ? { ...n, isRead: true } : n));
  }
  async function markAllRead() {
    await fetch("/api/notifications", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ all: true }) });
    setNotifications((ns) => ns.map((n) => ({ ...n, isRead: true })));
  }

  const unread = notifications.filter((n) => !n.isRead).length;
  const tabs: { key: Tab; label: string; icon: string; badge?: number }[] = [
    { key: "profile", label: t("账号设置"), icon: "⚙" },
    { key: "heroes", label: t("我发布的神人"), icon: "🦸" },
    { key: "messages", label: t("站内消息"), icon: "📬", badge: unread },
    { key: "danger", label: t("危险区域"), icon: "⚠" },
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 py-10">
      <h1 className="font-comic text-4xl comic-title text-marvel-red mb-6">{t("个人设置")}</h1>

      <div className="card-comic p-5 md:p-6 mb-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-5">
          <div className="w-16 h-16 shrink-0 border-2 border-black bg-marvel-yellow flex items-center justify-center shadow-[3px_3px_0_#000]">
            <span className="font-comic text-3xl text-marvel-red uppercase">{(currentUser || "?").slice(0, 1)}</span>
          </div>
          <div className="min-w-0">
            <p className="font-comic text-2xl break-all">{currentUser}</p>
            <p className="text-sm text-gray-500">ID {myUserId}</p>
          </div>
          <div className="sm:ml-auto flex gap-4 text-center">
            <div><b className="text-marvel-blue text-xl">{stats.heroCount}</b><p className="text-xs text-gray-500">{t("神人")}</p></div>
            <div><b className="text-marvel-blue text-xl">{stats.commentCount}</b><p className="text-xs text-gray-500">{t("吐槽")}</p></div>
            <div><b className="text-marvel-blue text-xl">{unread}</b><p className="text-xs text-gray-500">{t("未读消息")}</p></div>
          </div>
        </div>
      </div>

      <div className="card-comic p-4 md:p-6 flex flex-col md:flex-row gap-6">
        <nav className="md:w-48 shrink-0 flex md:flex-col gap-1 overflow-x-auto">
          {tabs.map((tb) => (
            <button key={tb.key} onClick={() => setTab(tb.key)}
              className={`text-left px-3 py-2 border-2 border-black whitespace-nowrap ${tab === tb.key ? "bg-marvel-red text-white" : "bg-white hover:bg-gray-100"}`}>
              {tb.icon} {tb.label}
              {!!tb.badge && <span className="ml-auto inline-block text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-marvel-red text-white">{tb.badge}</span>}
            </button>
          ))}
        </nav>

        <div className="flex-1 min-w-0">
          {tab === "profile" && (
            <section className="card-comic p-6">
              <h2 className="font-comic text-2xl mb-4">{t("账号设置")}</h2>
              <p className="text-gray-600 mb-4">{t("当前用户名：")}<b className="text-marvel-blue">{currentUser}</b></p>
              {msg && <p className="text-sm font-bold text-marvel-red mb-3" role="status">{msg}</p>}
              <form onSubmit={saveProfile} className="space-y-4">
                <div>
                  <label className="block font-bold mb-1">{t("新用户名（留空不改）")}</label>
                  <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder={t("1-20字符")}
                    className="w-full px-3 py-2 border-2 border-black rounded-sm focus:outline-none focus:ring-2 focus:ring-marvel-red" />
                </div>
                <div>
                  <label className="block font-bold mb-1">{t("新密码（留空不改）")}</label>
                  <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder={t("新密码")}
                    className="w-full px-3 py-2 border-2 border-black rounded-sm focus:outline-none focus:ring-2 focus:ring-marvel-red" />
                </div>
                <button type="submit" className="btn-comic bg-marvel-yellow px-6 py-2">{t("保存修改")}</button>
              </form>
            </section>
          )}

          {tab === "heroes" && (
            <section className="card-comic p-6">
              <div className="flex items-center justify-between mb-4 gap-2 flex-wrap">
                <h2 className="font-comic text-2xl">{t("我发布的神人")}</h2>
                <Link href="/create" className="text-sm px-3 py-1 border-2 border-black bg-marvel-yellow hover:bg-yellow-300 font-bold">{t("发布新神人")}</Link>
              </div>
              {!heroesLoaded ? <p className="text-gray-500">{t("加载中")}…</p>
                : myHeroes.length === 0 ? <p className="text-gray-500">{t("暂无发布的神人")}</p>
                : <div className="space-y-3">{myHeroes.map((h) => (
                    <div key={h.id} className="p-4 border-2 border-black">
                      <div className="flex items-start justify-between gap-2 flex-wrap">
                        <div className="min-w-0 flex-1">
                          <a href={`/heroes/${h.id}`} className="font-comic text-xl text-marvel-blue hover:underline break-all">{h.nickname}</a>
                          <span className="ml-2 text-[11px] font-bold px-1.5 py-0.5 border border-black bg-gray-100">{h.board === "red" ? t("超神榜") : t("热瓜榜")}</span>
                          <p className="text-sm text-gray-600 mt-1 line-clamp-2 break-all">{h.intro ? h.intro.slice(0, 120) : t("暂无简介")}</p>
                          <div className="flex gap-3 text-xs text-gray-500 mt-2">
                            <span>{t("赞")} {h.likes}</span><span>{t("踩")} {h.dislikes}</span><span>{t("吐槽")} {h.comments}</span>
                          </div>
                        </div>
                        <a href={`/heroes/${h.id}`} className="text-center text-xs px-3 py-1 border-2 border-black bg-marvel-yellow hover:bg-yellow-300 shrink-0">{t("查看详情")}</a>
                      </div>
                    </div>
                  ))}</div>}
            </section>
          )}

          {tab === "messages" && (
            <section className="card-comic p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-comic text-2xl">{t("📬 站内消息")}</h2>
                {notifications.length > 0 && <button onClick={markAllRead} className="text-sm text-marvel-blue font-bold hover:underline">{t("全部标为已读")}</button>}
              </div>
              {notifications.length === 0 ? <p className="text-gray-500">{t("暂无消息")}</p>
                : <div className="space-y-2 max-h-[560px] overflow-y-auto pr-1">{notifications.map((n) => (
                    <div key={n.id} className={`p-3 border-2 border-black ${n.isRead ? "bg-gray-100" : "bg-marvel-yellow/30"}`}>
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-bold">{t(n.title)}</p>
                        {!n.isRead && <button onClick={() => markRead(n.id)} className="shrink-0 text-[10px] font-bold px-1.5 py-0.5 bg-marvel-red text-white rounded-full">{t("标为已读")}</button>}
                      </div>
                      {n.href ? (
                        <Link href={n.href} target="_blank" onClick={() => { if (!n.isRead) markRead(n.id); }}
                          className="inline-flex items-baseline gap-1 text-sm mt-1 text-marvel-blue-dark hover:underline">
                          <span>{n.content}</span><span className="text-xs">↗</span>
                        </Link>
                      ) : <p className="text-sm mt-1 whitespace-pre-wrap">{n.content}</p>}
                      <p className="text-xs text-gray-400 mt-1">{new Date(n.createdAt).toLocaleString("zh-CN")}</p>
                    </div>
                  ))}</div>}
            </section>
          )}

          {tab === "danger" && (
            <section className="card-comic p-6 border-marvel-red">
              <h2 className="font-comic text-2xl text-marvel-red mb-2">{t("危险区域")}</h2>
              <p className="text-sm text-gray-600 mb-4">{t("注销后用户名将永久保留，无法再次使用。")}</p>
              <button onClick={deleteAccount} className="btn-comic bg-marvel-red text-white px-6 py-2">{t("注销账号")}</button>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
