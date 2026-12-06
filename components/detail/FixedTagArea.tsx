"use client";

import { useState } from "react";
import { useI18n } from "@/lib/i18n";
import type { PresetTag } from "./types";

/** 固定标签模式：只显示管理员预置的标签，用户点击投票计数（再点取消自己的票），不能自行添加。 */
export default function FixedTagArea({
  heroId,
  presetTags,
  me,
  frozen = false,
  onUpdate,
}: {
  heroId: string;
  presetTags: PresetTag[];
  me: { id: string; isAdmin?: boolean; username?: string } | null;
  frozen?: boolean;
  onUpdate: (tags: PresetTag[]) => void;
}) {
  const { t: tr } = useI18n();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [local, setLocal] = useState<PresetTag[]>(presetTags);

  async function toggle(tag: PresetTag) {
    if (frozen || busy) return;
    if (!me) return setMsg(tr("请先登录"));
    setBusy(true);
    setMsg("");
    try {
      const res = await fetch("/api/preset-tags", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ presetTagId: tag.id, heroId }),
      });
      const d = await res.json();
      if (d.ok) {
        const next = local.map((item) =>
          item.id === tag.id
            ? { ...item, votes: d.votes, voted: d.voted }
            : item
        );
        setLocal(next);
        onUpdate(next);
      } else {
        setMsg(d.error || tr("操作失败"));
      }
    } catch {
      setMsg(tr("网络错误，请稍后重试"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      {local.length === 0 ? (
        <span className="text-gray-400 italic">{tr("管理员暂未设置标签")}</span>
      ) : (
        <div className="flex flex-wrap gap-2">
          {local.map((tag) => (
            <button
              key={tag.id}
              onClick={() => toggle(tag)}
              disabled={busy || frozen}
              className={`tag-chip ${tag.voted ? "bg-marvel-red text-white" : "bg-marvel-yellow/80"}`}
              title={frozen ? tr("冻结期间标签已暂停") : tr("点击计数，再点取消")}
            >
              {tag.name} <b>{tag.votes}</b>
            </button>
          ))}
        </div>
      )}
      {msg && <p className="text-sm text-marvel-red mt-2 font-bold">{msg}</p>}
    </div>
  );
}
