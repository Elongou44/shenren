"use client";

import { useState } from "react";
import { useI18n } from "@/lib/i18n";
import type { Tag } from "./types";

const MAX_MY_TAGS = 3; // 每人每神人最多添加 3 条标签

export default function TagArea({
  heroId,
  nickname,
  tags,
  myTagCount = 0,
  me,
  frozen = false,
  onUpdate,
}: {
  heroId: string;
  nickname: string;
  tags: Tag[];
  myTagCount?: number;
  me: { id: string; isAdmin?: boolean; username?: string } | null;
  frozen?: boolean;
  onUpdate: (tags: Tag[]) => void;
}) {
  const { t: tr } = useI18n();
  const [newTag, setNewTag] = useState("");
  const [myVotes, setMyVotes] = useState<Set<string>>(new Set());
  const [msg, setMsg] = useState("");
  const [tagBusy, setTagBusy] = useState(false); // 标签操作防连点
  const [addedCount, setAddedCount] = useState(myTagCount); // 我已添加的标签数（服务端值为初始）
  const isAdmin = !!me?.isAdmin;
  const atLimit = addedCount >= MAX_MY_TAGS;

  async function toggleTag(tagId: string, name: string) {
    if (frozen) return;
    if (!me) return setMsg(tr("请先登录"));
    if (tagBusy) return;
    setTagBusy(true);
    try {
      const res = await fetch("/api/tags", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ heroId, name }),
      });
      const d = await res.json();
      if (d.ok) {
        setMyVotes((prev) => {
          const next = new Set(prev);
          if (next.has(tagId)) next.delete(tagId);
          else next.add(tagId);
          return next;
        });
        // 票数归零后标签已被服务端删除，前端同步移除
        if (d.deleted) {
          onUpdate(tags.filter((item) => item.id !== tagId));
          setMyVotes((prev) => { const next = new Set(prev); next.delete(tagId); return next; });
          setMsg(tr("该标签已无人投票，自动移除"));
        } else {
          onUpdate(tags.map((item) => (item.id === tagId ? { ...item, votes: d.votes } : item)));
          setMsg("");
        }
        // 用后端返回的权威计数同步额度（撤销自己创建的标签后会腾出名额）
        if (typeof d.myTagCount === "number") setAddedCount(d.myTagCount);
      } else setMsg(d.error);
    } finally {
      setTagBusy(false);
    }
  }

  async function addTag(e: React.FormEvent) {
    e.preventDefault();
    if (frozen) return;
    if (!me) return setMsg(tr("请先登录"));
    if (tagBusy) return;
    if (atLimit) return setMsg(tr("每个神人最多添加 3 条标签"));
    const clean = newTag.trim();
    if (!/^[\u4e00-\u9fa5]{1,6}$/.test(clean)) {
      return setMsg(tr("标签只能是1-6个汉字"));
    }
    setTagBusy(true);
    try {
      const res = await fetch("/api/tags", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ heroId, name: clean }),
      });
      const d = await res.json();
      if (d.ok) {
        const existing = tags.find((item) => item.id === d.tagId);
        if (existing) {
          onUpdate(tags.map((item) => (item.id === d.tagId ? { ...item, votes: d.votes } : item)));
        } else {
          // 新标签：首个添加者就是当前用户，管理员即时显示添加者名
          onUpdate([...tags, { id: d.tagId, name: clean, votes: d.votes, creatorName: isAdmin ? me?.username ?? null : null }]);
        }
        setMyVotes((prev) => new Set(prev).add(d.tagId));
        if (typeof d.myTagCount === "number") setAddedCount(d.myTagCount);
        setNewTag("");
        setMsg("");
      } else setMsg(d.error);
    } finally {
      setTagBusy(false);
    }
  }

  /** 管理员删除标签：二次确认后走后台 action，成功即同步移除 */
  async function deleteTag(tagId: string, name: string) {
    if (tagBusy) return;
    if (!confirm(tr("确定删除标签") + `「${name}」？` + tr("删除后不可恢复。"))) return;
    setTagBusy(true);
    setMsg("");
    try {
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "deleteTag", tagId }),
      });
      const d = await res.json();
      if (!res.ok || !d.ok) {
        setMsg(d.error || tr("操作失败"));
        return;
      }
      onUpdate(tags.filter((item) => item.id !== tagId));
      setMyVotes((prev) => { const next = new Set(prev); next.delete(tagId); return next; });
      setMsg(tr("标签已删除"));
    } catch {
      setMsg(tr("网络错误，请稍后重试"));
    } finally {
      setTagBusy(false);
    }
  }

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {tags.length === 0 && <span className="text-gray-400 italic">{frozen ? tr("暂无标签") : tr("暂无标签，来给「{name}」贴第一个吧").replace("{name}", nickname)}</span>}
        {tags.map((item) => (
          <span key={item.id} className="inline-flex flex-col items-start gap-1">
            <span className="inline-flex items-center">
              <button
                onClick={() => toggleTag(item.id, item.name)}
                disabled={tagBusy || frozen}
                className={`tag-chip rounded-r-none ${myVotes.has(item.id) ? "bg-marvel-red text-white" : "bg-marvel-yellow/80"}`}
                title={frozen ? tr("冻结期间标签已暂停") : tr("点击投票，再点取消")}
              >
                {item.name} <b>{item.votes}</b>
              </button>
              {isAdmin && (
                <button
                  onClick={() => deleteTag(item.id, item.name)}
                  disabled={tagBusy}
                  className="tag-chip rounded-l-none border-l-0 bg-white text-marvel-red hover:bg-marvel-red hover:text-white disabled:opacity-60 transition-colors font-bold"
                  title={tr("删除标签")}
                  aria-label={tr("删除标签") + item.name}
                >
                  ✕
                </button>
              )}
            </span>
            {isAdmin && (
              <span className="text-[11px] leading-none text-gray-500 pl-0.5">
                {tr("添加者")}：{item.creatorName || tr("未知")}
              </span>
            )}
          </span>
        ))}
      </div>
      {!frozen && (
        <>
          <form onSubmit={addTag} className="flex gap-2 mt-4">
            <input
              value={newTag}
              onChange={(e) => setNewTag(e.target.value)}
              placeholder={atLimit
                ? tr("已达上限：每个神人最多添加 3 条标签")
                : tr("给「{name}」加标签（1-6个汉字）").replace("{name}", nickname)}
              disabled={atLimit}
              className="px-3 py-1.5 border-2 border-black rounded-sm text-sm focus:outline-none focus:ring-2 focus:ring-marvel-red disabled:bg-gray-100 disabled:text-gray-500"
            />
            <button type="submit" disabled={tagBusy || atLimit} className="btn-comic bg-marvel-blue text-white px-3 py-1.5 text-sm disabled:opacity-60">
              {tr("添加")}
            </button>
          </form>
          {me && (
            <p className="text-xs text-gray-500 mt-1.5">
              {tr("你已添加 {n} / 3 条标签").replace("{n}", String(addedCount))}
              {atLimit ? ` · ${tr("取消自己添加的标签后可继续添加")}` : ""}
            </p>
          )}
        </>
      )}
      {msg && <p className="text-sm text-marvel-red mt-2 font-bold">{msg}</p>}
    </div>
  );
}
