"use client";
import Turnstile, { type TurnstileHandle } from "@/components/Turnstile";

import { useRef, useState } from "react";
import { useI18n } from "@/lib/i18n";

/** 编辑神人简介弹窗：发布者专用，含图片上传/录像ID，过 Turnstile 与敏感词 */
export default function IntroEditor({
  heroId,
  initial,
  canChangeBoard = false,
  onClose,
  onSaved,
}: {
  heroId: string;
  initial: { intro: string; introImages: string[]; introReplayId: string | null; board: "red" | "black" };
  canChangeBoard?: boolean; // 未上架/整改冻结态可换榜；已上架不可
  onClose: () => void;
  onSaved: (v: { intro: string; introImages: string[]; introReplayId: string | null; board: "red" | "black" }) => void;
}) {
  const { t } = useI18n();
  const [intro, setIntro] = useState(initial.intro);
  const [board, setBoard] = useState<"red" | "black">(initial.board === "red" ? "red" : "black");
  const [images, setImages] = useState<string[]>(initial.introImages);
  const [replayId, setReplayId] = useState(initial.introReplayId || "");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");
  const turnstileRef = useRef<TurnstileHandle>(null);
  const [token, setToken] = useState("");

  async function handleFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setUploading(true);
    setErr("");
    for (const file of files) {
      const fd = new FormData();
      fd.append("file", file);
      try {
        const res = await fetch("/api/upload", { method: "POST", body: fd });
        const d = await res.json();
        if (d.ok) setImages((prev) => [...prev, d.url]);
        else setErr(d.error || t("图片上传失败"));
      } catch {
        setErr(t("图片上传失败，请重试"));
      }
    }
    setUploading(false);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    if (!intro.trim()) return setErr(t("神人简介必填"));
    setSaving(true);
    setErr("");
    try {
      const res = await fetch(`/api/heroes/${heroId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          intro,
          introImages: images,
          introReplayId: replayId.trim() || undefined,
          board,
          turnstileToken: token || turnstileRef.current?.getToken() || "",
        }),
      });
      const d = await res.json();
      if (d.ok) onSaved({ intro: intro.trim(), introImages: images, introReplayId: replayId.trim() || null, board: d.board || board });
      else {
        setErr(d.error || t("保存失败"));
        turnstileRef.current?.reset();
      }
    } catch {
      setErr(t("网络错误，请稍后重试"));
      turnstileRef.current?.reset();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="veil-glass fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="glass-panel card-comic glass-pop p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <h2 className="font-comic text-2xl text-marvel-red mb-4">{t("✏️ 编辑神人简介")}</h2>
        <form onSubmit={save} className="space-y-4">
          {canChangeBoard && (
            <div>
              <label className="block font-bold mb-1">{t("发布榜单（可修改）")}</label>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setBoard("black")}
                  className={`btn-comic flex-1 px-3 py-2 text-sm ${board === "black" ? "bg-black text-white" : "bg-white text-black"}`}
                >
                  {t("💀 热瓜榜")}
                </button>
                <button
                  type="button"
                  onClick={() => setBoard("red")}
                  className={`btn-comic flex-1 px-3 py-2 text-sm ${board === "red" ? "bg-marvel-red text-white" : "bg-white text-black"}`}
                >
                  {t("🔥 超神榜")}
                </button>
              </div>
              <p className="text-xs text-gray-500 mt-1">{t("被打回后可改换榜单，改完提交复审会按新榜单重新审核。")}</p>
            </div>
          )}
          <div>
            <label className="block font-bold mb-1">{t("简介（必填）")}</label>
            <textarea
              value={intro}
              onChange={(e) => setIntro(e.target.value)}
              placeholder={t("说说 TA 神在哪...（1-200字）")}
              maxLength={200}
              rows={4}
              className="w-full px-3 py-2 border-2 border-black rounded-sm focus:outline-none focus:ring-2 focus:ring-marvel-red resize-none"
            />
            <div className="text-right text-xs text-gray-500">{intro.length}/200</div>
          </div>
          <div>
            <label className="flex items-center gap-2 text-sm font-bold mb-1">
              🎞️ {t("对局录像 ID")} <span className="text-gray-500 font-normal text-xs">{t("（选填，10-13位数字）")}</span>
            </label>
            <input
              value={replayId}
              onChange={(e) => setReplayId(e.target.value.replace(/[^\d]/g, "").slice(0, 13))}
              placeholder={t("如 1234567890123")}
              inputMode="numeric"
              className="w-full px-3 py-1.5 border-2 border-black rounded-sm text-sm focus:outline-none focus:ring-2 focus:ring-marvel-red"
            />
          </div>
          <div>
            {images.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-2">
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
            <label className="cursor-pointer btn-comic bg-white px-3 py-1.5 text-sm inline-flex">
              {uploading ? t("上传中...") : t("📷 添加图片（选填）")}
              <input type="file" accept="image/*" multiple onChange={handleFiles} className="hidden" />
            </label>
          </div>
          <Turnstile ref={turnstileRef} onToken={setToken} />
          {err && <p className="text-marvel-red font-bold text-sm">{err}</p>}
          <div className="flex gap-2">
            <button type="submit" disabled={saving || uploading} className="btn-comic bg-marvel-blue text-white px-6 py-2 disabled:opacity-60">
              {saving ? t("保存中...") : t("保存简介")}
            </button>
            <button type="button" onClick={onClose} className="btn-comic bg-white px-6 py-2">{t("取消")}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
