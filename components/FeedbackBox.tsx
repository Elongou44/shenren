"use client";
import Turnstile, { type TurnstileHandle } from "@/components/Turnstile";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useI18n } from "@/lib/i18n";

type FeedbackMessageItem = { id: string; sender: string; content: string; createdAt: string };
type FeedbackItem = {
  id: string;
  content: string;
  category: string;
  status: string;
  isRead: boolean;      // 管理员是否已读
  userRead: boolean;    // 我是否已读管理员最新回复
  reply: string | null;
  repliedAt: string | null;
  createdAt: string;
  messages?: FeedbackMessageItem[];
};

const CATEGORY_LABEL: Record<string, string> = {
  suggestion: "💬 建议",
  bug: "🐛 问题反馈",
  other: "📝 其他",
};

export default function FeedbackBox() {
  const { t } = useI18n();
  const [me, setMe] = useState<{ id: string; username: string } | null | undefined>(undefined);
  const [content, setContent] = useState("");
  const [category, setCategory] = useState("suggestion");
  const [token, setToken] = useState("");
  const [items, setItems] = useState<FeedbackItem[]>([]);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);
  const turnstileRef = useRef<TurnstileHandle>(null);

  // 追问：展开的工单 id、内容、token、防连点
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyContent, setReplyContent] = useState("");
  const [replyToken, setReplyToken] = useState("");
  const replyTurnstileRef = useRef<TurnstileHandle>(null);
  const [markingId, setMarkingId] = useState<string | null>(null);

  const loadMine = useCallback(async () => {
    const res = await fetch("/api/feedback");
    if (res.ok) {
      const d = await res.json();
      setItems(d.items || []);
    }
  }, []);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        setMe(d.user || null);
        if (d.user) loadMine();
      })
      .catch(() => setMe(null));
  }, [loadMine]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return; // 防连点
    setLoading(true);
    setError("");
    setSuccess("");
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content, category, turnstileToken: token || turnstileRef.current?.getToken() || "" }),
      });
      const d = await res.json();
      if (d.ok) {
        setContent("");
        setToken("");
        setSuccess(t("已收到你的意见，感谢反馈！管理员会在后台查看并回复。"));
        loadMine();
      } else {
        setError(d.error || t("提交失败"));
        turnstileRef.current?.reset(); // token 一次性，失败后换新 token 才能重试
      }
    } catch {
      setError(t("网络错误，请稍后重试"));
      turnstileRef.current?.reset();
    } finally {
      setLoading(false);
    }
  }

  async function submitReply(e: React.FormEvent, feedbackId: string) {
    e.preventDefault();
    if (loading) return;
    const clean = replyContent.trim();
    if (!clean) return setError(t("回复内容不能为空"));
    if (clean.length > 500) return setError(t("回复内容需在 500 字以内"));
    setLoading(true);
    setError("");
    setSuccess("");
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reply",
          feedbackId,
          content: clean,
          turnstileToken: replyToken || replyTurnstileRef.current?.getToken() || "",
        }),
      });
      const d = await res.json();
      if (d.ok) {
        setReplyContent("");
        setReplyToken("");
        setReplyingTo(null);
        setSuccess(t("回复已发送"));
        await loadMine();
      } else {
        setError(d.error || t("提交失败"));
        replyTurnstileRef.current?.reset();
      }
    } catch {
      setError(t("网络错误，请稍后重试"));
      replyTurnstileRef.current?.reset();
    } finally {
      setLoading(false);
    }
  }

  /** 标记我已读：只消自己侧的「新回复」提示，不影响管理员侧的已读/待处理状态 */
  async function markRead(feedbackId: string) {
    if (markingId) return; // 防连点
    setMarkingId(feedbackId);
    setError("");
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "markRead", feedbackId }),
      });
      const d = await res.json();
      if (d.ok) {
        await loadMine();
      } else {
        setError(d.error || t("操作失败"));
      }
    } catch {
      setError(t("网络错误，请稍后重试"));
    } finally {
      setMarkingId(null);
    }
  }

  const unreadCount = items.filter((f) => !f.userRead).length;

  // 加载中
  if (me === undefined) {
    return <div className="max-w-3xl mx-auto px-4 py-12 text-center font-bold animate-pulse">{t("加载中...")}</div>;
  }

  // 游客：引导登录
  if (me === null) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16">
        <div className="card-comic p-10 text-center animate-pop">
          <div className="text-5xl mb-4">📮</div>
          <h1 className="font-comic text-4xl text-marvel-red comic-title mb-3">{t("意见箱")}</h1>
          <p className="text-gray-700 mb-6">
            {t("意见箱仅对注册用户开放。登录后即可向管理员提交建议、反馈问题，并查看回复。")}
          </p>
          <Link href="/login" className="btn-comic inline-block bg-marvel-red text-white px-8 py-3 text-lg">
            {t("登录后使用")}
          </Link>
        </div>
      </div>
    );
  }

  // 已登录用户
  return (
    <div className="max-w-3xl mx-auto px-4 py-12">
      <div className="text-center mb-8">
        <h1 className="font-comic text-4xl md:text-5xl text-marvel-red comic-title">{t("📮 意见箱")}</h1>
        <p className="text-gray-600 mt-2">{t("有什么想说的？你的建议和反馈会被管理员看到")}</p>
      </div>

      <div className="card-comic p-6 md:p-8 animate-pop mb-8">
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="block font-bold mb-2">{t("意见类型")}</label>
            <div className="flex flex-wrap gap-2">
              {Object.entries(CATEGORY_LABEL).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setCategory(key)}
                  className={`btn-comic px-4 py-2 text-sm ${
                    category === key ? "bg-marvel-energy text-black" : "bg-white text-black"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block font-bold mb-1">{t("意见内容")}</label>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={t("说说你的建议或遇到的问题（1-500字）")}
              maxLength={500}
              rows={5}
              className="w-full px-3 py-2 border-2 border-black rounded-sm focus:outline-none focus:ring-2 focus:ring-marvel-red resize-y"
            />
            <p className="text-right text-xs text-gray-500">{content.length}/500</p>
          </div>
          <Turnstile ref={turnstileRef} onToken={setToken} />
          {error && <p className="text-marvel-red font-bold">{error}</p>}
          {success && <p className="text-green-700 font-bold">{success}</p>}
          <button
            type="submit"
            disabled={loading}
            className="btn-comic w-full bg-marvel-red text-white py-3 text-lg disabled:opacity-60"
          >
            {loading ? t("提交中...") : t("提交意见")}
          </button>
        </form>
        <div className="mt-4 space-y-1 text-sm text-gray-500">
          <p>{t("· 每人每天最多提交 5 条，请勿灌水")}</p>
          <p>{t("· 请文明用语，广告、辱骂等内容会被拒绝")}</p>
          <p>{t("· 管理员回复后，你会在「站内消息」收到通知")}</p>
          <p>{t("· 意见工单已开启持续对话，可来回沟通。")}</p>
          <p>{t("· 管理员回复后会出现「未读回复」，看过点「标记我已读」即可消除。")}</p>
        </div>
      </div>

      {/* 我的意见 */}
      <div className="flex items-center gap-3 mb-4 flex-wrap">
        <h2 className="font-comic text-2xl text-marvel-blue-dark">{t("我的意见")}</h2>
        {unreadCount > 0 && (
          <span className="text-xs bg-marvel-red text-white px-2 py-1 border-2 border-black font-bold">
            🔴 {unreadCount} {t("新回复")}
          </span>
        )}
      </div>
      {items.length === 0 ? (
        <p className="text-gray-500 text-center py-6">{t("还没有提交过意见")}</p>
      ) : (
        <div className="space-y-4">
          {items.map((f) => (
            <div key={f.id} className={`card-comic p-4 ${!f.userRead ? "bg-marvel-yellow/20" : ""}`}>
              <div className="flex items-center justify-between flex-wrap gap-2 mb-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-sm">{t(CATEGORY_LABEL[f.category] || "📝 其他")}</span>
                  {!f.userRead && (
                    <span className="text-xs bg-marvel-red text-white px-2 border border-black font-bold">
                      {t("未读回复")}
                    </span>
                  )}
                  <span className={`text-xs px-2 border border-black ${f.isRead ? "bg-gray-100 text-gray-500" : "bg-gray-200 text-gray-700"}`}>
                    {f.isRead ? t("管理员已读") : t("管理员未读")}
                  </span>
                </div>
                <span className="text-xs text-gray-500">
                  {new Date(f.createdAt).toLocaleString("zh-CN")}
                </span>
              </div>
              {/* 对话时间线：优先用 messages，历史工单兼容从 content/reply 构造 */}
              {(() => {
                const thread = (f.messages && f.messages.length > 0)
                  ? f.messages
                  : [
                      { id: f.id + "-u", sender: "user", content: f.content, createdAt: f.createdAt },
                      ...(f.reply ? [{ id: f.id + "-a", sender: "admin", content: f.reply, createdAt: f.repliedAt || f.createdAt }] : []),
                    ];
                return (
                  <div className="mt-3 space-y-2">
                    <p className="text-xs font-bold text-gray-500">{t("对话记录")}</p>
                    {thread.map((m) => {
                      const isAdmin = m.sender === "admin";
                      return (
                        <div
                          key={m.id}
                          className={`border-l-4 px-3 py-2 ${isAdmin ? "border-marvel-blue bg-blue-50" : "border-marvel-yellow bg-yellow-50/60"}`}
                        >
                          <p className={`text-xs font-bold mb-1 ${isAdmin ? "text-marvel-blue" : "text-gray-600"}`}>
                            {isAdmin ? t("管理员") : t("我")} · {new Date(m.createdAt).toLocaleString("zh-CN")}
                          </p>
                          <p className="text-gray-800 whitespace-pre-wrap break-all">{m.content}</p>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}

              {/* 用户追问入口 */}
              {replyingTo === f.id ? (
                <form onSubmit={(e) => submitReply(e, f.id)} className="mt-3 space-y-2 border-t-2 border-black pt-3">
                  <textarea
                    value={replyContent}
                    onChange={(e) => setReplyContent(e.target.value)}
                    placeholder={t("补充你的问题或追问...（1-500字）")}
                    maxLength={500}
                    rows={3}
                    className="w-full px-3 py-2 border-2 border-black rounded-sm focus:outline-none focus:ring-2 focus:ring-marvel-red resize-y"
                  />
                  <div className="text-right text-xs text-gray-500">{replyContent.length}/500</div>
                  <Turnstile ref={replyTurnstileRef} onToken={setReplyToken} />
                  <div className="flex gap-2">
                    <button type="submit" disabled={loading} className="btn-comic bg-marvel-blue text-white px-4 py-1.5 text-sm disabled:opacity-60">
                      {loading ? t("提交中...") : t("发送追问")}
                    </button>
                    <button type="button" onClick={() => { setReplyingTo(null); setReplyContent(""); }} className="btn-comic bg-white px-4 py-1.5 text-sm">
                      {t("取消")}
                    </button>
                  </div>
                </form>
              ) : (
                <div className="mt-3 flex items-center gap-4 flex-wrap">
                  <button
                    onClick={() => { setReplyingTo(f.id); setReplyContent(""); }}
                    className="text-sm font-bold text-marvel-blue hover:underline"
                  >
                    ↩️ {t("继续追问")}
                  </button>
                  {!f.userRead && (
                    <button
                      onClick={() => markRead(f.id)}
                      disabled={markingId === f.id}
                      className="btn-comic bg-white px-3 py-1.5 text-sm disabled:opacity-60"
                    >
                      ✓ {t("标记我已读")}
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
