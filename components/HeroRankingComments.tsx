"use client";
import Turnstile, { type TurnstileHandle } from "@/components/Turnstile";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useI18n } from "@/lib/i18n";
import { timeAgo } from "@/lib/time";

type Comment = {
  id: string;
  content: string;
  images: string[];
  createdAt: string;
  userId: string;
  username: string;
  authorBanned: boolean;
  canDelete: boolean;
};

type Me = { id: string; isAdmin: boolean; username?: string } | null;

/** 单个英雄名下的吐槽区：展开时按需加载，文字+图片，复用敏感词/Turnstile/限流。 */
export default function HeroRankingComments({
  heroKey,
  heroName,
  me,
}: {
  heroKey: string;
  heroName: string;
  me: Me;
}) {
  const { t } = useI18n();
  const [items, setItems] = useState<Comment[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [content, setContent] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const turnstileRef = useRef<TurnstileHandle>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/hero-ranking/comments?heroKey=${encodeURIComponent(heroKey)}`);
      const d = await res.json();
      if (Array.isArray(d.items)) {
        setItems(d.items);
        setCursor(d.nextCursor || null);
        setHasMore(!!d.hasMore);
      }
      setLoaded(true);
    } catch {
      setMsg(t("加载失败，请稍后再试"));
      setLoaded(true);
    } finally {
      setLoading(false);
    }
  }, [heroKey, t]);

  useEffect(() => {
    load();
  }, [load]);

  async function loadMore() {
    if (!cursor || loading) return;
    setLoading(true);
    try {
      const res = await fetch(
        `/api/hero-ranking/comments?heroKey=${encodeURIComponent(heroKey)}&cursor=${encodeURIComponent(cursor)}`
      );
      const d = await res.json();
      if (Array.isArray(d.items)) {
        setItems((prev) => [...prev, ...d.items]);
        setCursor(d.nextCursor || null);
        setHasMore(!!d.hasMore);
      }
    } finally {
      setLoading(false);
    }
  }

  async function onPickImages(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setUploading(true);
    setMsg("");
    try {
      const uploaded: string[] = [];
      for (const f of files) {
        const fd = new FormData();
        fd.append("file", f);
        const res = await fetch("/api/upload", { method: "POST", body: fd });
        const d = await res.json();
        if (res.ok && d.url) uploaded.push(d.url);
        else { setMsg(d.error || t("图片上传失败")); break; }
      }
      setImages((prev) => [...prev, ...uploaded].slice(0, 9));
    } catch {
      setMsg(t("图片上传失败"));
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function submit() {
    if (!content.trim()) { setMsg(t("请先写点什么")); return; }
    setSubmitting(true);
    setMsg("");
    try {
      const res = await fetch("/api/hero-ranking/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          heroKey,
          content: content.trim(),
          images,
          turnstileToken: turnstileToken || turnstileRef.current?.getToken() || "",
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        setMsg(d.error || t("发布失败"));
        turnstileRef.current?.reset();
        return;
      }
      setContent("");
      setImages([]);
      setMsg(t("发布成功，感谢你的吐槽！"));
      turnstileRef.current?.reset();
      await load();
    } catch {
      setMsg(t("发布失败，请稍后再试"));
    } finally {
      setSubmitting(false);
    }
  }

  async function remove(id: string) {
    if (!window.confirm(t("确定删除这条吐槽吗？"))) return;
    setMsg("");
    try {
      const res = await fetch(`/api/hero-ranking/comments?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      const d = await res.json();
      if (!res.ok) { setMsg(d.error || t("删除失败")); return; }
      setItems((prev) => prev.filter((c) => c.id !== id));
      setMsg(t("已删除"));
    } catch {
      setMsg(t("删除失败"));
    }
  }

  return (
    <div className="mt-3 border-t-2 border-dashed border-black/20 pt-3 text-left">
      <p className="text-xs font-bold text-marvel-blue-dark mb-2">
        {t("关于")} {heroName} {t("的吐槽")}（{items.length}{hasMore ? "+" : ""}）
      </p>

      {/* 发布框 */}
      {me ? (
        <div className="space-y-2 mb-3">
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            maxLength={200}
            placeholder={t("说说你对这个英雄的看法…")}
            className="w-full px-3 py-2 border-2 border-black rounded-sm focus:outline-none focus:ring-2 focus:ring-marvel-red text-sm resize-y"
            rows={2}
          />
          <div className="flex flex-wrap items-center gap-2">
            <label className="cursor-pointer text-sm px-3 py-1.5 border-2 border-black bg-white hover:bg-marvel-energy cut-corner font-bold">
              {uploading ? t("上传中...") : t("📷 添加图片")}
              <input type="file" accept="image/*" multiple onChange={onPickImages} className="hidden" />
            </label>
            <Turnstile ref={turnstileRef} onToken={setTurnstileToken} />
            <button
              onClick={submit}
              disabled={submitting}
              className="btn-comic bg-marvel-red text-white px-5 py-1.5 font-comic disabled:opacity-50"
            >
              {submitting ? t("发布中...") : t("发布吐槽")}
            </button>
          </div>
          {images.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {images.map((url, i) => (
                <div key={url} className="relative">
                  <img src={url} alt="" className="w-16 h-16 object-cover border-2 border-black" />
                  <button
                    onClick={() => setImages((prev) => prev.filter((_, j) => j !== i))}
                    className="absolute -top-2 -right-2 bg-black text-white rounded-full w-5 h-5 text-xs leading-none"
                    aria-label={t("移除图片")}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}
          {msg && <p className="text-xs text-marvel-red font-bold">{msg}</p>}
        </div>
      ) : (
        <p className="text-xs text-gray-500 mb-3">
          <a href="/login" className="text-marvel-blue underline">{t("登录")}</a> {t("后才能参与吐槽")}
        </p>
      )}

      {/* 吐槽列表 */}
      {loading && !loaded ? (
        <p className="text-xs text-gray-500 animate-pulse">{t("加载中...")}</p>
      ) : items.length === 0 ? (
        <p className="text-xs text-gray-500">{t("还没有吐槽，来抢第一沙发")}</p>
      ) : (
        <ul className="space-y-2">
          {items.map((c) => (
            <li key={c.id} className="border-b border-black/10 pb-2 last:border-0">
              <div className="flex items-center gap-2 text-xs text-gray-500">
                <b className={c.authorBanned ? "line-through" : "text-black"}>
                  {c.username}
                </b>
                <span>{timeAgo(c.createdAt)}</span>
                {c.canDelete && (
                  <button onClick={() => remove(c.id)} className="ml-auto text-marvel-red hover:underline">
                    {t("删除")}
                  </button>
                )}
              </div>
              <p className="text-sm whitespace-pre-wrap break-words mt-0.5">{c.content}</p>
              {c.images.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-1">
                  {c.images.map((url) => (
                    <img key={url} src={url} alt="" className="max-w-[120px] max-h-[120px] object-cover border border-black" loading="lazy" />
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {hasMore && (
        <button onClick={loadMore} disabled={loading} className="mt-2 text-xs text-marvel-blue underline disabled:opacity-50">
          {t("加载更多")}
        </button>
      )}
    </div>
  );
}
