"use client";
import Turnstile, { type TurnstileHandle } from "@/components/Turnstile";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ConfirmDialog from "@/components/create/ConfirmDialog";
import { useI18n } from "@/lib/i18n";
import { timeAgo, absoluteTime } from "@/lib/time";
import ReportButton from "./ReportButton";
import ReplySection from "./ReplySection";
import type { Comment, Me } from "./types";

export default function CommentSection({ heroId, nickname, me, frozen = false }: { heroId: string; nickname: string; me: Me; frozen?: boolean }) {
  const { t } = useI18n();
  const [comments, setComments] = useState<Comment[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [sort, setSort] = useState<"time" | "likes">("time");
  const [content, setContent] = useState("");
  const [replayId, setReplayId] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [images, setImages] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const turnstileRef = useRef<TurnstileHandle>(null);
  const observerRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false); // 发布吐槽防连点
  const [confirmOpen, setConfirmOpen] = useState(false); // 发布前规则确认弹窗
  const [confirmChecked, setConfirmChecked] = useState(false); // 规则确认勾选
  const [voteBusyId, setVoteBusyId] = useState<string | null>(null); // 吐槽赞踩防连点
  const [deleteBusyId, setDeleteBusyId] = useState<string | null>(null); // 删除吐槽防连点
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set()); // 展开的连续吐槽组（默认折叠）
  const [revealedFolded, setRevealedFolded] = useState<Set<string>>(new Set()); // 用户点开查看的折叠吐槽
  const [commentsEnabled, setCommentsEnabled] = useState(true); // 吐槽总开关（管理员恒可，普通用户随开关）

  function revealFolded(id: string) {
    setRevealedFolded((prev) => new Set(prev).add(id));
  }

  const fetchComments = useCallback(
    async (nextCursor: string | null, reset: boolean) => {
      if (loading) return;
      setLoading(true);
      const params = new URLSearchParams({ heroId, sort, limit: "10" });
      if (nextCursor) params.set("cursor", nextCursor);
      const res = await fetch(`/api/comments?${params}`);
      const data = await res.json();
      setComments((prev) => (reset ? data.items : [...prev, ...data.items]));
      setCursor(data.nextCursor);
      setHasMore(data.hasMore);
      setCommentsEnabled(data.commentsVisible !== false);
      setLoading(false);
    },
    [heroId, sort, loading]
  );

  useEffect(() => {
    setComments([]);
    setCursor(null);
    setHasMore(true);
    fetchComments(null, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [heroId, sort]);

  useEffect(() => {
    const el = observerRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (e) => {
        if (e[0].isIntersecting && hasMore && !loading && comments.length > 0) {
          fetchComments(cursor, false);
        }
      },
      { rootMargin: "100px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, loading, cursor, comments.length, fetchComments]);

  async function handleFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    setUploading(true);
    const urls: string[] = [];
    for (const file of files) {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const d = await res.json();
      if (d.ok) urls.push(d.url);
      else setMsg(d.error);
    }
    setImages((prev) => [...prev, ...urls]);
    setUploading(false);
  }

  /** 点「发布吐槽」先做校验，再弹规则确认框，勾选后才真正提交 */
  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (frozen) return;
    if (!me) return setMsg(t("请先登录后再吐槽"));
    if (!content.trim()) return setMsg(t("请输入吐槽内容"));
    if (submitting) return;
    setMsg("");
    setConfirmChecked(false);
    setConfirmOpen(true);
  }

  /** 确认弹窗勾选后真正提交（token 在此刻读取，避免弹窗停留过久过期） */
  async function doSubmit() {
    if (submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ heroId, content, images, replayId: replayId.trim() || undefined, turnstileToken: turnstileToken || turnstileRef.current?.getToken() || "" }),
      });
      const d = await res.json();
      if (d.ok) {
        setConfirmOpen(false);
        setConfirmChecked(false);
        setContent("");
        setReplayId("");
        setImages([]);
        setMsg("");
        fetchComments(null, true);
      } else {
        setMsg(d.error);
        turnstileRef.current?.reset(); // token 一次性，失败后换新 token 才能重试
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function copyReplayId(id: string, value: string) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(value);
      } else {
        // 非 HTTPS / 老浏览器降级方案
        const ta = document.createElement("textarea");
        ta.value = value;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      setMsg(t("复制失败，请手动复制"));
    }
  }

  async function voteComment(id: string, value: number) {
    if (frozen) return;
    if (!me) return setMsg(t("请先登录"));
    if (voteBusyId) return;
    setVoteBusyId(id);
    try {
      const res = await fetch(`/api/comments/${id}/vote`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ value }),
      });
      const d = await res.json();
      if (d.ok) {
        setComments((prev) =>
          prev.map((c) =>
            c.id === id ? { ...c, likes: d.likes, dislikes: d.dislikes, myVote: d.myVote } : c
          )
        );
      } else setMsg(d.error);
    } finally {
      setVoteBusyId(null);
    }
  }

  async function deleteComment(id: string) {
    if (frozen) return;
    if (deleteBusyId) return;
    const isAdmin = !!me?.isAdmin;
    // 管理员：直接删除，选填理由随站内通知告知发布者（作者自删无需理由）
    let reason = "";
    if (isAdmin) {
      const input = prompt(t("管理员可直接删除该吐槽（立即生效）。\n可填写理由，将随站内通知告知发布者（选填，留空则无）："), "");
      if (input === null) return;
      reason = input.trim();
    } else if (!confirm(t("确定删除这条吐槽吗？"))) return;
    setDeleteBusyId(id);
    try {
      const res = isAdmin
        ? await fetch("/api/admin", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "deleteComment", commentId: id, reason }),
          })
        : await fetch("/api/delete-request", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ type: "comment", id }),
          });
      const d = await res.json();
      if (d.ok) {
        setComments((prev) => prev.filter((c) => c.id !== id));
      } else setMsg(d.error);
    } finally {
      setDeleteBusyId(null);
    }
  }

  // 把连续同一人的吐槽归为一组：每组首条固定展示，其余默认折叠
  const commentGroups = useMemo(() => {
    const groups: { key: string; user: string; items: Comment[] }[] = [];
    for (const c of comments) {
      const last = groups[groups.length - 1];
      if (last && last.items[0].userId === c.userId) {
        last.items.push(c);
      } else {
        groups.push({ key: c.id, user: c.username, items: [c] });
      }
    }
    return groups;
  }, [comments]);

  function toggleGroup(key: string) {
    setExpandedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  // 单条吐槽气泡（供首条与展开后的后续条目复用）
  function renderBubble(c: Comment, key: string) {
    const isSelf = !!me && c.userId === me.id; // 自己发布的吐槽不能赞踩
    const isFolded = !!c.folded;               // 是否被管理员折叠（真实性争议）
    const revealed = isFolded && revealedFolded.has(c.id); // 用户是否已点开查看
    return (
      <div id={`comment-${c.id}`} className={`speech-bubble p-3 sm:p-5 mt-4 scroll-mt-20 ${isFolded && !revealed ? "opacity-80" : ""}`}>
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="flex items-center gap-1.5 min-w-0">
            <span className="font-bold text-marvel-blue break-all min-w-0">@{c.username}</span>
            {c.authorBanned && (
              <span className="px-1.5 py-0.5 text-[10px] leading-none font-bold text-white bg-marvel-red border border-black cut-corner shrink-0" title={t("该用户已被永久陨落")}>
                {t("已陨落")}
              </span>
            )}
          </span>
          {/* 手机端只显示相对时间，绝对时间放 title；宽屏才并排显示完整时间 */}
          <span className="text-xs text-gray-400 whitespace-nowrap shrink-0" title={absoluteTime(c.createdAt)}>
            {timeAgo(c.createdAt, t)}<span className="hidden sm:inline"> · {absoluteTime(c.createdAt)}</span>
          </span>
        </div>

        {/* 折叠占位：默认收起，用户可点「仍要查看」展开 */}
        {isFolded && !revealed ? (
          <div className="bg-gray-100 border-2 border-dashed border-gray-400 px-3 py-3 cut-corner">
            <p className="text-sm font-bold text-gray-600">⚠️ {t("该吐槽因真实性争议已被暂时折叠")}</p>
            <p className="text-xs text-gray-500 mt-1">{c.foldReason || t("内容仍保留，管理员核实后可解除折叠。")}</p>
            <button
              onClick={() => revealFolded(c.id)}
              className="btn-comic bg-white px-3 py-1 text-xs mt-2"
            >
              👁 {t("仍要查看")}
            </button>
          </div>
        ) : (
          <>
        {isFolded && (
          <div className="bg-yellow-50 border-l-4 border-marvel-yellow px-3 py-1.5 mb-2 text-xs text-gray-700">
            ⚠️ {t("该吐槽已被暂时折叠（真实性争议）")} · {c.foldReason}
          </div>
        )}
        <p className="whitespace-pre-wrap break-words">{c.content}</p>
        {c.images.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-3">
            {c.images.map((url, i) => (
              <a key={i} href={url} target="_blank" rel="noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={url} alt={t("吐槽图片")} loading="lazy" decoding="async" className="max-w-[200px] max-h-[200px] object-cover border-2 border-black" />
              </a>
            ))}
          </div>
        )}
        {/* 对局录像ID + 一键复制 */}
        {c.replayId && (
          <div className="mt-3 inline-flex items-center gap-2 bg-marvel-energy/30 border-2 border-black px-3 py-1.5 cut-corner">
            <span className="text-sm">🎞️</span>
            <span className="text-xs font-bold text-gray-700">{t("录像 ID")}</span>
            <code className="font-comic text-base text-marvel-blue-dark tracking-wider">{c.replayId}</code>
            <button
              onClick={() => copyReplayId(c.id, c.replayId!)}
              className="btn-comic bg-white px-2 py-0.5 text-xs"
              title={t("复制录像ID，粘贴到游戏内回放区搜索")}
            >
              {copiedId === c.id ? t("✓ 已复制") : t("📋 复制")}
            </button>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-3 sm:mt-4">
          {/* 左侧：赞踩 */}
          <div className="flex items-center gap-3 shrink-0">
            <button onClick={() => voteComment(c.id, 1)} disabled={voteBusyId !== null || frozen || isSelf || isFolded} title={isSelf ? t("不能给自己发布的吐槽投票") : isFolded ? t("折叠期间不能赞踩") : undefined} className={`text-sm font-bold whitespace-nowrap disabled:opacity-50 ${isSelf || isFolded ? "cursor-not-allowed text-gray-400" : c.myVote === 1 ? "text-marvel-red" : "text-gray-600"}`}>
              👍 {c.likes}
            </button>
            <button onClick={() => voteComment(c.id, -1)} disabled={voteBusyId !== null || frozen || isSelf || isFolded} title={isSelf ? t("不能给自己发布的吐槽投票") : isFolded ? t("折叠期间不能赞踩") : undefined} className={`text-sm font-bold whitespace-nowrap disabled:opacity-50 ${isSelf || isFolded ? "cursor-not-allowed text-gray-400" : c.myVote === -1 ? "text-marvel-blue" : "text-gray-600"}`}>
              👎 {c.dislikes}
            </button>
            {isSelf && (
              <span className="text-[11px] text-gray-400 italic whitespace-nowrap">{t("自己的吐槽不能赞踩")}</span>
            )}
          </div>
          {/* 右侧：举报 / 删除 */}
          <div className="flex items-center gap-3 ml-auto shrink-0">
            {!frozen && !isFolded && me && c.userId !== me.id && (
              <ReportButton type="comment" targetId={c.id} targetLabel={`@${c.username}`} noAuto />
            )}
            {/* 删除：作者本人可自删；管理员可直删任意吐槽（含折叠的） */}
            {!frozen && me && (c.userId === me.id || me.isAdmin) && (
              <button onClick={() => deleteComment(c.id)} disabled={deleteBusyId !== null} title={me.isAdmin && c.userId !== me.id ? t("管理员删除（选填理由，将通知发布者）") : undefined} className={`text-sm whitespace-nowrap hover:text-marvel-red disabled:opacity-50 ${me.isAdmin && c.userId !== me.id ? "font-bold text-marvel-red" : "text-gray-400"}`}>
                {me.isAdmin && c.userId !== me.id ? `🗑 ${t("删除")}` : t("删除")}
              </button>
            )}
            {!frozen && !isFolded && !me && (
              <button onClick={() => setMsg(t("请先登录后再举报"))} className="text-sm text-gray-500 hover:text-marvel-red font-bold whitespace-nowrap">
                🚩 {t("报告疑虑")}
              </button>
            )}
          </div>
        </div>
          {/* 多层回复区：折叠状态或冻结时不显示入口 */}
          {!isFolded && (
            <ReplySection commentId={c.id} heroNickname={nickname} me={me} frozen={frozen} />
          )}
          </>
        )}
      </div>
    );
  }

  return (
    <div>
      {/* 发布吐槽：冻结期间或吐槽总开关关闭时隐藏 */}
      {frozen ? (
        <div className="card-comic p-4 mb-8 bg-gray-100 text-center font-bold text-gray-600">
          {t("该神人已被冻结，吐槽功能已暂停，仅可浏览。")}
        </div>
      ) : !commentsEnabled ? (
        <div className="card-comic p-4 mb-8 bg-gray-100 text-center font-bold text-gray-600">
          {t("吐槽功能暂未开放，敬请理解。")}
        </div>
      ) : (
      <form onSubmit={submit} className="card-comic p-4 mb-8">
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder={t("说说你对「{name}」的看法...（1-200字）").replace("{name}", nickname)}
          maxLength={200}
          rows={3}
          className="w-full px-3 py-2 border-2 border-black rounded-sm focus:outline-none focus:ring-2 focus:ring-marvel-red resize-none"
        />
        <div className="flex items-center justify-between mt-2 text-sm text-gray-500">
          <span>{content.length}/200</span>
        </div>
        {/* 对局录像ID（可选） */}
        <div className="mt-3">
          <label className="block text-sm font-bold text-gray-800 mb-1">
            🎞️ {t("对局录像 ID")}
            <span className="text-gray-500 font-normal text-xs sm:ml-2 block sm:inline mt-0.5 sm:mt-0">{t("（选填，10-13位数字，可在游戏内回放）")}</span>
          </label>
          <input
            value={replayId}
            onChange={(e) => setReplayId(e.target.value.replace(/[^\d]/g, "").slice(0, 13))}
            placeholder={t("如 1234567890123（结算界面/战绩里复制）")}
            inputMode="numeric"
            className="w-full px-3 py-1.5 border-2 border-black rounded-sm text-sm focus:outline-none focus:ring-2 focus:ring-marvel-red"
          />
        </div>
        {images.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-2">
            {images.map((url, i) => (
              <div key={i} className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={url} alt={t("预览")} className="w-20 h-20 object-cover border-2 border-black" />
                <button
                  type="button"
                  onClick={() => setImages(images.filter((_, idx) => idx !== i))}
                  className="absolute -top-2 -right-2 bg-marvel-red text-white rounded-full w-5 h-5 text-xs border border-black"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}
        <div className="flex items-center justify-between mt-3 flex-wrap gap-2">
          <label className="cursor-pointer btn-comic bg-white px-3 py-1.5 text-sm">
            {uploading ? t("上传中...") : t("📷 添加图片")}
            <input type="file" accept="image/*" multiple onChange={handleFiles} className="hidden" />
          </label>
          <Turnstile ref={turnstileRef} onToken={setTurnstileToken} />
          <button type="submit" disabled={submitting} className="btn-comic bg-marvel-red text-white px-6 py-1.5 disabled:opacity-60">
            {submitting ? t("发布中...") : t("发布吐槽")}
          </button>
        </div>
        {msg && <p className="text-sm text-marvel-red mt-2 font-bold">{msg}</p>}
      </form>
      )}
      {/* 发布前规则确认：勾选后才真正提交，与发布神人页流程一致 */}
      <ConfirmDialog
        open={confirmOpen}
        step={1}
        totalSteps={1}
        title="吐槽发布确认"
        subjectLabel="待发布的吐槽"
        subjectValue={content.trim()}
        rules={[
          "不支持也不鼓励发布带有负情绪的用词，但绝对反对只攻击而不说明事由的。",
          "严禁拉帮结派、恶意组织刷赞刷踩（如互相约票、集中点赞或点踩），一经发现按违规处理。",
        ]}
        rulesIntro="发布前请确认以下内容"
        confirmText="我已确认该吐槽符合规则，违反规则带来的惩罚我自愿接受"
        confirmLabel="确认发布"
        checked={confirmChecked}
        onCheckedChange={setConfirmChecked}
        onConfirm={doSubmit}
        onCancel={() => { setConfirmOpen(false); setConfirmChecked(false); }}
      />

      {/* 排序 */}
      <div className="flex gap-2 mb-4">
        <button
          onClick={() => setSort("time")}
          className={`px-3 py-1 border-2 border-black font-bold text-sm ${sort === "time" ? "bg-marvel-yellow" : "bg-white"}`}
        >
          {t("最新")}
        </button>
        <button
          onClick={() => setSort("likes")}
          className={`px-3 py-1 border-2 border-black font-bold text-sm ${sort === "likes" ? "bg-marvel-yellow" : "bg-white"}`}
        >
          {t("点赞最多")}
        </button>
      </div>

      {/* 吐槽列表 */}
      <div className="space-y-5">
        {comments.length === 0 && !loading ? (
          <div className="text-center py-10 text-gray-500">{t("还没有吐槽，来抢沙发！")}</div>
        ) : (
          commentGroups.map((g) => {
            const expanded = expandedGroups.has(g.key);
            const rest = g.items.slice(1);
            return (
              <div key={g.key}>
                {renderBubble(g.items[0], g.key)}
                {rest.length > 0 && (
                  <div className="ml-2 sm:ml-4 md:ml-8 border-l-4 border-marvel-yellow pl-2 sm:pl-3 md:pl-4">
                    <button
                      onClick={() => toggleGroup(g.key)}
                      className="btn-comic bg-marvel-yellow text-xs px-3 py-1 mt-2"
                    >
                      {expanded ? t("▲ 收起") : `▼ ${t("展开")} @${g.user} ${t("的另外")} ${rest.length} ${t("条吐槽")}`}
                    </button>
                    {expanded && rest.map((c) => renderBubble(c, c.id))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
      <div ref={observerRef} className="h-10 mt-4 flex items-center justify-center">
        {loading && <span className="animate-pulse font-bold">{t("加载中...")}</span>}
        {!hasMore && comments.length > 0 && <span className="text-gray-400 text-sm">{t("— 到底了 —")}</span>}
      </div>
    </div>
  );
}
