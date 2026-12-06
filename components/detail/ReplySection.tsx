"use client";
import Turnstile, { type TurnstileHandle } from "@/components/Turnstile";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ConfirmDialog from "@/components/create/ConfirmDialog";
import { useI18n } from "@/lib/i18n";
import { timeAgo, absoluteTime } from "@/lib/time";
import ReportButton from "./ReportButton";
import type { Reply, Me } from "./types";

type Props = {
  commentId: string;
  heroNickname: string;
  me: Me;
  frozen?: boolean;
  /** 有新增回复时通知父组件刷新计数 */
  onCountChange?: (n: number) => void;
};

const MAX_INDENT = 3; // 超过该层级后拉平，避免屏幕被挤窄

export default function ReplySection({ commentId, heroNickname, me, frozen, onCountChange }: Props) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [replies, setReplies] = useState<Reply[]>([]);
  const [loading, setLoading] = useState(false);
  const [enabled, setEnabled] = useState(true);
  const [content, setContent] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [replyTo, setReplyTo] = useState<Reply | null>(null); // 正在回复某条回复（@对象）
  const [msg, setMsg] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmChecked, setConfirmChecked] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState("");
  const turnstileRef = useRef<TurnstileHandle>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const userToggled = useRef(false); // 用户是否手动切换过展开态；避免自动展开与重新加载互相触发

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/comments/${commentId}/replies`, { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        const items: Reply[] = d.items || [];
        setReplies(items);
        setEnabled(d.enabled !== false);
        onCountChange?.(items.length);
        // 有回复且用户没手动收起过 → 默认展开，一进详情页就能看到回复
        if (items.length > 0 && !userToggled.current) setOpen(true);
      }
    } catch { /* 忽略 */ }
    setLoading(false);
  }, [commentId, onCountChange]);

  useEffect(() => {
    // 挂载即加载回复数，让折叠态入口也能显示「查看 N 条回复」；展开时再刷新一次拿最新内容
    load();
  }, [open, load]);

  // 构建 id→reply 映射与深度（按 parentId 层级，封顶 MAX_INDENT）
  const { byId, depthOf } = useMemo(() => {
    const map = new Map<string, Reply>();
    replies.forEach((r) => map.set(r.id, r));
    const cache = new Map<string, number>();
    const depthOf = (r: Reply): number => {
      if (cache.has(r.id)) return cache.get(r.id)!;
      let d = 0;
      let cur: Reply | undefined = r;
      const seen = new Set<string>();
      while (cur?.parentId && !seen.has(cur.id)) {
        seen.add(cur.id);
        d += 1;
        cur = map.get(cur.parentId);
      }
      const capped = Math.min(d, MAX_INDENT);
      cache.set(r.id, capped);
      return capped;
    };
    return { byId: map, depthOf };
  }, [replies]);

  // 回复按钮触发
  function startReply(reply: Reply | null) {
    if (frozen) return;
    if (!me) { setMsg(t("请先登录后再回复")); return; }
    if (!enabled) { setMsg(t("回复功能已暂停")); return; }
    setReplyTo(reply);
    setContent(reply ? `@${reply.username} ` : "");
    setMsg("");
    setConfirmChecked(false);
    setTimeout(() => inputRef.current?.focus(), 0);
  }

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
      else setMsg(d.error || t("图片上传失败"));
    }
    setImages((prev) => [...prev, ...urls].slice(0, 9));
    setUploading(false);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!me) { setMsg(t("请先登录后再回复")); return; }
    if (!content.trim() || content.trim() === `@${replyTo?.username || ""}`.trim()) {
      setMsg(t("请输入回复内容"));
      return;
    }
    if (submitting) return;
    setMsg("");
    setConfirmChecked(false);
    setConfirmOpen(true);
  }

  async function doSubmit() {
    if (submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/comments/${commentId}/replies`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content,
          images,
          parentId: replyTo?.id || null,
          turnstileToken: turnstileToken || turnstileRef.current?.getToken() || "",
        }),
      });
      const d = await res.json();
      if (d.ok) {
        setConfirmOpen(false);
        setConfirmChecked(false);
        setContent("");
        setImages([]);
        setReplyTo(null);
        setMsg("");
        turnstileRef.current?.reset();
        setOpen(true); // 发布后自动展开，让作者立刻看到自己的回复
        await load();
      } else {
        setMsg(d.error);
        turnstileRef.current?.reset();
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function deleteReply(id: string, isSelf: boolean) {
    if (frozen) return;
    const isAdmin = !!me?.isAdmin;
    // 管理员：直接删除，选填理由随站内通知告知发布者；作者：删除自己的回复无需理由
    let reason = "";
    if (isAdmin && !isSelf) {
      const input = window.prompt(t("管理员可直接删除该回复（立即生效）。\n可填写理由，将随站内通知告知发布者（选填，留空则无）："), "");
      if (input === null) return;
      reason = input.trim();
    } else if (!window.confirm(t("确定删除这条回复吗？"))) return;

    setBusyId(id);
    try {
      const res = isAdmin && !isSelf
        ? await fetch("/api/admin", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "deleteReply", replyId: id, reason }),
          })
        : await fetch(`/api/comments/${commentId}/replies`, {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ replyId: id }),
          });
      const d = await res.json();
      if (d.ok) await load();
      else setMsg(d.error || t("删除失败"));
    } catch {
      setMsg(t("网络错误，请稍后重试"));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="mt-3">
      <button
        onClick={() => { userToggled.current = true; setOpen((v) => !v); }}
        className={replies.length > 0 && !open
          ? "text-sm font-bold px-2 py-0.5 border-2 border-black bg-marvel-yellow text-black cut-corner hover:bg-marvel-red hover:text-white"
          : "text-sm font-bold text-marvel-blue hover:text-marvel-red"}
      >
        {open
          ? t("▲ 收起回复")
          : replies.length > 0
            ? `💬 ${t("查看")} ${replies.length} ${t("条回复")}`
            : `💬 ${t("回复")}`}
      </button>

      {open && (
        <div className="mt-2 border-t-2 border-dashed border-gray-300 pt-3">
          {!enabled && (
            <div className="bg-gray-100 border-2 border-dashed border-gray-400 px-3 py-2 mb-3 cut-corner text-sm text-gray-600 font-bold">
              {t("回复功能已暂停")}
            </div>
          )}
          {loading ? (
            <p className="text-sm text-gray-400 animate-pulse">{t("加载中...")}</p>
          ) : replies.length === 0 ? (
            <p className="text-sm text-gray-400">{t("还没有回复，来说两句吧。")}</p>
          ) : (
            <div className="space-y-1.5">
              {replies.map((r) => {
                const depth = depthOf(r);
                const isSelf = !!me && r.userId === me.id;
                return (
                  <div
                    key={r.id}
                    id={`reply-${r.id}`}
                    className="reply-item bg-marvel-paper/60 border-l-4 border-marvel-blue px-2.5 sm:px-3 py-1.5 sm:py-2 cut-corner scroll-mt-20"
                    style={{ ["--reply-depth" as string]: depth } as React.CSSProperties}
                  >
                    <div className="flex items-center justify-between gap-2">
                      {/* 用户名与「回复 @对象」合并到一行，减少占位 */}
                      <span className="font-bold text-sm text-marvel-blue break-all min-w-0">
                        <span className="hover:underline">@{r.username}</span>
                        {r.authorBanned && (
                          <span className="ml-1 px-1 py-0.5 text-[10px] leading-none font-bold text-white bg-marvel-red border border-black cut-corner whitespace-nowrap" title={t("该用户已被永久陨落")}>
                            {t("已陨落")}
                          </span>
                        )}
                        {r.targetName && (
                          <span className="ml-1 font-normal text-[11px] text-gray-500 whitespace-nowrap">{t("回复")} @{r.targetName}</span>
                        )}
                      </span>
                      <span className="text-[11px] text-gray-400 whitespace-nowrap shrink-0" title={absoluteTime(r.createdAt)}>{timeAgo(r.createdAt, t)}</span>
                    </div>
                    <p className="text-sm text-gray-800 whitespace-pre-wrap break-words mt-0.5">{r.content}</p>
                    {r.images.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-1.5">
                        {r.images.map((url, i) => (
                          <a key={i} href={url} target="_blank" rel="noreferrer">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={url} alt={t("回复图片")} loading="lazy" decoding="async" className="max-w-[120px] max-h-[120px] object-cover border-2 border-black" />
                          </a>
                        ))}
                      </div>
                    )}
                    {/* 工具行：仅登录且未冻结时渲染，避免未登录时每条回复底部出现孤立的右对齐举报按钮 */}
                    {me && !frozen && (
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1">
                        {enabled && (
                          <button onClick={() => startReply(r)} className="text-xs font-bold text-gray-500 hover:text-marvel-red">
                            ↩ {t("回复")}
                          </button>
                        )}
                        {!isSelf && (
                          <ReportButton type="reply" targetId={r.id} targetLabel={`@${r.username}`} compact />
                        )}
                        {/* 删除：作者本人可自删；管理员可直删任意回复 */}
                        {(isSelf || me.isAdmin) && (
                          <button
                            onClick={() => deleteReply(r.id, isSelf)}
                            disabled={busyId === r.id}
                            title={me.isAdmin && !isSelf ? t("管理员删除（选填理由，将通知发布者）") : undefined}
                            className={`text-xs hover:text-marvel-red disabled:opacity-50 ml-auto ${me.isAdmin && !isSelf ? "font-bold text-marvel-red" : "text-gray-400"}`}
                          >
                            {me.isAdmin && !isSelf ? `🗑 ${t("删除")}` : t("删除")}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* 回复输入框 */}
          {enabled && !frozen && me && (
            <form onSubmit={submit} className="mt-3 bg-white border-2 border-black p-3 cut-corner">
              {replyTo && (
                <div className="flex items-center gap-2 mb-2 text-xs text-gray-600">
                  <span>{t("正在回复")} @{replyTo.username}</span>
                  <button type="button" onClick={() => { setReplyTo(null); setContent(""); }} className="text-marvel-red font-bold">
                    {t("取消")}
                  </button>
                </div>
              )}
              <textarea
                ref={inputRef}
                value={content}
                onChange={(e) => setContent(e.target.value.slice(0, 200))}
                placeholder={t("写下你的回复...（1-200字）")}
                maxLength={200}
                rows={2}
                className="w-full px-2 py-1.5 border-2 border-black rounded-sm text-sm focus:outline-none focus:ring-2 focus:ring-marvel-red resize-none"
              />
              {images.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-2">
                  {images.map((url, i) => (
                    <div key={i} className="relative">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={url} alt={t("预览")} className="w-14 h-14 object-cover border-2 border-black" />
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
              <div className="flex items-center justify-between mt-2 flex-wrap gap-2">
                <label className="cursor-pointer btn-comic bg-white px-2 py-1 text-xs">
                  {uploading ? t("上传中...") : t("📷 添加图片")}
                  <input type="file" accept="image/*" multiple onChange={handleFiles} className="hidden" />
                </label>
                <Turnstile ref={turnstileRef} onToken={setTurnstileToken} />
                <button type="submit" disabled={submitting} className="btn-comic bg-marvel-red text-white px-4 py-1 text-sm disabled:opacity-60">
                  {submitting ? t("发送中...") : t("发送回复")}
                </button>
              </div>
              {msg && <p className="text-sm text-marvel-red mt-2 font-bold">{msg}</p>}
            </form>
          )}
          {enabled && !frozen && !me && (
            <p className="text-xs text-gray-500 mt-2">🔒 {t("登录后可以回复或举报")}</p>
          )}
        </div>
      )}

      {/* 发布前规则确认 */}
      <ConfirmDialog
        open={confirmOpen}
        step={1}
        totalSteps={1}
        title="回复发布确认"
        subjectLabel="待发布的回复"
        subjectValue={content.trim()}
        rules={[
          "只针对内容讨论，不引战、不骂战、不攻击他人。",
          "质疑神人真实性请说明具体理由或依据，不空扣帽子。",
          "严禁拉帮结派、恶意组织刷赞刷踩（如互相约票、集中点赞或点踩），一经发现按违规处理。",
          "若不良回复过多，管理员将暂停整个回复功能。",
        ]}
        rulesIntro="发布前请确认以下内容"
        confirmText="我已阅读并同意以上规则，违反将自愿接受处理"
        confirmLabel="确认发送"
        checked={confirmChecked}
        onCheckedChange={setConfirmChecked}
        onConfirm={doSubmit}
        onCancel={() => { setConfirmOpen(false); setConfirmChecked(false); }}
      />
    </div>
  );
}
