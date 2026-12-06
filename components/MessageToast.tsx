"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useI18n } from "@/lib/i18n";

type Latest = { id: string; title: string; content: string; href?: string | null };

// 已提示过的最新一条站内消息 id：同一条消息只主动弹一次，刷新页面不再重复打扰。
// 用户把消息全部标为已读后清空，下一条新消息会再次弹出。
const ALERTED_ID_KEY = "shenren-message-toast-alerted-id";
const POLL_MS = 20_000;

/**
 * 新消息浮动提示（右上、顶栏下方）：
 * - 轮询 /api/notifications/unread，发现「比上次更新的未读消息」时弹出醒目提示，
 *   避免用户只盯着用户名上的小角标却没注意。
 * - 同一条消息只弹一次（id 记 localStorage），刷新不重复；全部已读后复位。
 * - z-[95]：低于进站全屏提示 z-[100]，高于公告 z-[90] 与顶栏 z-50。
 */
export default function MessageToast() {
  const { t } = useI18n();
  const pathname = usePathname();
  const [latest, setLatest] = useState<Latest | null>(null);
  const [count, setCount] = useState(0);
  const [visible, setVisible] = useState(false);
  const [animKey, setAnimKey] = useState(0);
  const alertedId = useRef<string | null>(null);

  useEffect(() => {
    try {
      alertedId.current = localStorage.getItem(ALERTED_ID_KEY) || null;
    } catch {
      alertedId.current = null;
    }
  }, []);

  const check = useCallback(() => {
    fetch("/api/notifications/unread", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { count?: number; latest?: Latest | null } | null) => {
        if (!d) return;
        const total = d.count ?? 0;
        const next = d.latest ?? null;
        if (total <= 0 || !next) {
          // 全部已读：复位基线，隐藏提示，下一条新消息可再次弹出
          setVisible(false);
          alertedId.current = null;
          try { localStorage.removeItem(ALERTED_ID_KEY); } catch { /* 忽略 */ }
          return;
        }
        if (next.id !== alertedId.current) {
          // 出现一条尚未提示过的新消息 → 弹出并记基线
          alertedId.current = next.id;
          try { localStorage.setItem(ALERTED_ID_KEY, next.id); } catch { /* 忽略 */ }
          setLatest(next);
          setCount(total);
          setVisible(true);
          setAnimKey((k) => k + 1);
        } else {
          // 同一条消息：只同步数量，不重复弹
          setCount(total);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    check();
    const timer = setInterval(check, POLL_MS);
    const onChanged = () => check();
    const onFocus = () => check();
    window.addEventListener("notifications-changed", onChanged);
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(timer);
      window.removeEventListener("notifications-changed", onChanged);
      window.removeEventListener("focus", onFocus);
    };
  }, [check]);

  // 用户正在消息页阅读时不打扰（页面本身已高亮未读消息）
  if (!visible || !latest || pathname === "/settings") return null;

  const preview = latest.content.length > 90 ? latest.content.slice(0, 90) + "…" : latest.content;

  return (
    <aside
      key={animKey}
      data-testid="message-toast"
      role="status"
      className="msg-toast fixed z-[95] top-[72px] right-3 md:right-6 w-[calc(100%-1.5rem)] md:w-[22rem] border-2 border-black bg-white shadow-[4px_4px_0_#000]"
    >
      <div className="flex items-center justify-between bg-marvel-blue border-b-2 border-black px-3 py-2">
        <h3 className="font-comic text-lg text-white flex items-center gap-2">
          <span className="msg-toast-bell">📬</span> {t("新消息提醒")}
        </h3>
        <button
          type="button"
          aria-label={t("关闭")}
          onClick={() => setVisible(false)}
          className="font-comic text-sm px-2 py-0.5 border-2 border-white text-white bg-white/10 hover:bg-white/25 transition-colors leading-none"
        >
          ×
        </button>
      </div>
      <div className="p-3">
        <p className="font-comic text-base text-marvel-red">
          {t("你有新的站内消息")}{count > 1 ? `（${count} ${t("条未读")}）` : ""}
        </p>
        <div className="mt-2 border-l-4 border-marvel-yellow bg-marvel-paper px-2.5 py-2">
          <p className="font-bold text-sm text-black">{t(latest.title)}</p>
          <p className="text-sm text-gray-700 mt-0.5 break-words">{preview}</p>
        </div>
        <Link
          href={latest.href || "/settings"}
          target={latest.href ? "_blank" : undefined}
          onClick={() => setVisible(false)}
          className="btn-comic mt-3 inline-flex bg-marvel-yellow px-4 py-1.5 text-sm"
        >
          {latest.href ? t("跳转原文") : t("查看消息")} →
        </Link>
      </div>
    </aside>
  );
}
