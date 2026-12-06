"use client";
import Turnstile, { type TurnstileHandle } from "@/components/Turnstile";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import ConfirmDialog from "@/components/create/ConfirmDialog";
import { useI18n } from "@/lib/i18n";

/** 昵称确认条款（中文原文即 i18n key） */
const NICKNAME_RULES = [
  "该昵称属于一个玩家的 id",
  "该昵称不指代某个争议事件",
  "该昵称非游戏玩家",
];
/** 神人简介确认条款 */
const INTRO_RULES = [
  "内容并非灌水，无意义",
  "该内容能准确说明你为什么觉得他神",
  "尽量用点评口吻客观描述，少用辱骂和情绪宣泄——点评式的简介更方便其他用户判断和互动",
  "我们不支持也不鼓励用户发布一些带有负面情绪的用词，但绝对反对只写了情绪不带说明的内容",
  "神人榜不收录因为打的菜上的，这个叫菜逼不叫神人",
  "禁止私人恩怨局，小团体团建（没有一点神人政治的）",
  "发布后需先经 AI 审核，明确违规会被打回，修改后可提交复审；拿不准的由管理员确认",
];

export default function CreateHeroForm() {
  const router = useRouter();
  const { t } = useI18n();
  const [me, setMe] = useState<{ id: string; username: string; isAdmin: boolean } | null | undefined>(undefined);
  const [nickname, setNickname] = useState("");
  const [board, setBoard] = useState<"red" | "black">("black");
  const [revealCreator, setRevealCreator] = useState(false); // 发布身份：默认匿名
  const [content, setContent] = useState("");
  const [replayId, setReplayId] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [token, setToken] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  // 发布确认流程：0=未开始 1=昵称确认 2=简介确认 3=自荐提醒确认
  const [confirmStep, setConfirmStep] = useState(0);
  const [nickChecked, setNickChecked] = useState(false);
  const [introChecked, setIntroChecked] = useState(false);
  const [selfChecked, setSelfChecked] = useState(false);
  const turnstileRef = useRef<TurnstileHandle>(null);


  useEffect(() => {
    // 从空榜单点进来时，URL 带 board=red|black，预选对应分区
    const b = new URLSearchParams(window.location.search).get("board");
    if (b === "red" || b === "black") setBoard(b);
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => setMe(d.user || null))
      .catch(() => setMe(null));
  }, []);

  // 加载中
  if (me === undefined) {
    return <div className="max-w-xl mx-auto px-4 py-12 text-center font-bold animate-pulse">{t("加载中...")}</div>;
  }

  // 游客：引导登录，不展示表单
  if (me === null) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16">
        <div className="card-comic p-10 text-center animate-pop">
          <div className="text-5xl mb-4">⚡</div>
          <h1 className="font-comic text-4xl text-marvel-red comic-title mb-3">{t("发布神人")}</h1>
          <p className="text-gray-700 mb-6">
            {t("发布神人仅对注册用户开放。登录后即可把遇到的神人挂上榜，并为 TA 补充标签与吐槽。")}
          </p>
          <div className="flex items-center justify-center gap-3">
            <Link href="/login" className="btn-comic inline-block bg-marvel-red text-white px-8 py-3 text-lg">
              {t("登录后发布")}
            </Link>
            <Link href="/register" className="btn-comic inline-block bg-white text-black px-6 py-3 text-lg">
              {t("注册")}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  async function handleFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setUploading(true);
    const urls: string[] = [];
    for (const file of files) {
      const fd = new FormData();
      fd.append("file", file);
      try {
        const res = await fetch("/api/upload", { method: "POST", body: fd });
        const d = await res.json();
        if (d.ok) urls.push(d.url);
        else setError(d.error || t("图片上传失败"));
      } catch {
        setError(t("图片上传失败，请重试"));
      }
    }
    setImages((prev) => [...prev, ...urls]);
    setUploading(false);
  }

  // 点击「发布」：先做基础校验，再进入第一步昵称确认
  function handlePublish(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;
    setError("");
    if (!nickname.trim()) {
      setError(t("请填写神人昵称"));
      return;
    }
    if (!content.trim()) {
      setError(t("请填写神人简介"));
      return;
    }
    setNickChecked(false);
    setIntroChecked(false);
    setSelfChecked(false);
    setConfirmStep(1);
  }

  // 最后一步勾选后真正提交
  async function submit() {
    if (loading) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/heroes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nickname,
          board,
          revealCreator,
          intro: content,
          introImages: images,
          introReplayId: replayId.trim() || undefined,
          turnstileToken: token || turnstileRef.current?.getToken() || "",
        }),
      });
      const d = await res.json();
      if (d.ok) {
        router.push(`/heroes/${d.id}`);
        router.refresh();
      } else {
        setError(d.error || t("发布失败"));
        setConfirmStep(0); // 回到表单让错误可见
        turnstileRef.current?.reset(); // token 一次性，失败后换新 token 才能重试
        setLoading(false);
      }
    } catch {
      setError(t("网络错误，请稍后重试"));
      setConfirmStep(0);
      turnstileRef.current?.reset();
      setLoading(false);
    }
  }

  return (
    <div className="max-w-xl mx-auto px-4 py-12">
      <div className="card-comic p-8 animate-pop">
        <h1 className="font-comic text-4xl text-marvel-red comic-title text-center mb-1">{t("发布神人")}</h1>
        <p className="text-center text-gray-600 mb-6">{t("遇到神人了？把 TA 挂上榜")}</p>
        <form onSubmit={handlePublish} className="space-y-4">
          <div>
            <label className="block font-bold mb-1">{t("神人昵称")}</label>
            <input
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder={t("1-20字符，全网唯一")}
              maxLength={20}
              className="w-full px-3 py-2 border-2 border-black rounded-sm focus:outline-none focus:ring-2 focus:ring-marvel-red"
            />
            <p className="text-xs text-marvel-red font-bold mt-1">· {t("昵称全网唯一，禁止重复上报")}</p>
          </div>

          {/* 榜单分区：超神榜（正能量榜样）/ 热瓜榜（逆天整活），默认热瓜榜 */}
          <div>
            <label className="block font-bold mb-1">{t("发布到")}</label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setBoard("black")}
                className={`btn-comic flex-1 px-3 py-2 ${board === "black" ? "bg-black text-white" : "bg-white text-black"}`}
              >
                {t("💀 热瓜榜")}
              </button>
              <button
                type="button"
                onClick={() => setBoard("red")}
                className={`btn-comic flex-1 px-3 py-2 ${board === "red" ? "bg-marvel-red text-white" : "bg-white text-black"}`}
              >
                {t("🔥 超神榜")}
              </button>
            </div>
            <p className="text-xs text-gray-500 mt-1">{t("热瓜榜：逆天整活神人 · 超神榜：正能量榜样神人")}</p>
            {board === "black" && (
              <p className="text-xs text-marvel-red font-bold mt-1">{t("热瓜榜不是贬义的代名词，而是逆天整活太神")}</p>
            )}
          </div>

          {/* 发布身份：匿名（默认）/ 明牌（显示发布者用户名） */}
          <div>
            <label className="block font-bold mb-1">{t("发布身份")}</label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setRevealCreator(false)}
                className={`btn-comic flex-1 px-3 py-2 ${
                  !revealCreator ? "bg-black text-white" : "bg-white text-black"
                }`}
              >
                {t("🕶️ 匿名")}
              </button>
              <button
                type="button"
                onClick={() => setRevealCreator(true)}
                className={`btn-comic flex-1 px-3 py-2 ${
                  revealCreator ? "bg-marvel-blue text-white" : "bg-white text-black"
                }`}
              >
                {t("👤 明牌")}
              </button>
            </div>
            <p className="text-xs text-gray-500 mt-1">
              {t("明牌显示 @")}{me?.username || t("我")}{t(" · 匿名则不显示发布者")}
            </p>
          </div>

          {/* 神人简介（发布人维护，不作为吐槽发布） */}
          <div className="border-t-2 border-dashed border-black/30 pt-4">
            <label className="block font-bold mb-1">
              {t("神人简介")} <span className="text-marvel-red text-xs">{t("（必填）")}</span>
            </label>
            <p className="text-xs text-gray-600 font-bold mb-1">· {t("用点评的口吻说说 TA 神在哪：客观描述 TA 的离谱操作或事迹，少用辱骂宣泄，也方便其他用户判断和互动。")}</p>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={t("用点评说说 TA 神在哪，尽量别骂人...（必填，1-200字）")}
              maxLength={200}
              rows={3}
              className="w-full px-3 py-2 border-2 border-black rounded-sm focus:outline-none focus:ring-2 focus:ring-marvel-red resize-none"
            />
            <div className="text-right text-xs text-gray-500">{content.length}/200</div>

            {/* 对局录像ID（可选） */}
            <div className="mt-2">
              <label className="flex items-center gap-2 text-sm font-bold text-gray-800 mb-1">
                🎞️ {t("对局录像 ID")} <span className="text-gray-500 font-normal text-xs">{t("（选填，10-13位数字）")}</span>
              </label>
              <input
                value={replayId}
                onChange={(e) => setReplayId(e.target.value.replace(/[^\d]/g, "").slice(0, 13))}
                placeholder={t("如 1234567890123")}
                inputMode="numeric"
                className="w-full px-3 py-1.5 border-2 border-black rounded-sm text-sm focus:outline-none focus:ring-2 focus:ring-marvel-red"
              />
              <p className="text-xs text-gray-500 mt-1">· {t("对局录像 ID 让你的话更加可信")}</p>
            </div>

            {/* 图片（可选） */}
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
            <label className="cursor-pointer btn-comic bg-white px-3 py-1.5 text-sm inline-flex mt-2">
              {uploading ? t("上传中...") : t("📷 添加图片（选填）")}
              <input type="file" accept="image/*" multiple onChange={handleFiles} className="hidden" />
            </label>
          </div>

          <Turnstile ref={turnstileRef} onToken={setToken} />
          {error && <p className="text-marvel-red font-bold">{error}</p>}
          <button
            type="submit"
            disabled={loading || uploading}
            className="btn-comic w-full bg-marvel-red text-white py-3 text-lg disabled:opacity-60"
          >
            {loading ? t("发布中...") : t("发布神人")}
          </button>

          {/* 发布确认流程：昵称 → 简介 → 自荐提醒，三步都勾选后才真正提交 */}
          <ConfirmDialog
            open={confirmStep === 1}
            step={1}
            totalSteps={3}
            title="昵称确认"
            subjectLabel="待发布的昵称"
            subjectValue={nickname.trim()}
            rules={NICKNAME_RULES}
            confirmText="我已确认该昵称符合规则，违反规则带来的惩罚我自愿接受"
            confirmLabel="下一步"
            checked={nickChecked}
            onCheckedChange={setNickChecked}
            onConfirm={() => { setIntroChecked(false); setConfirmStep(2); }}
            onCancel={() => setConfirmStep(0)}
          />
          <ConfirmDialog
            open={confirmStep === 2}
            step={2}
            totalSteps={3}
            title="神人简介确认"
            subjectLabel="待发布的简介"
            subjectValue={content.trim()}
            rules={INTRO_RULES}
            confirmText="我已确认该内容符合规则，违反规则带来的惩罚我自愿接受"
            confirmLabel="下一步"
            checked={introChecked}
            onCheckedChange={setIntroChecked}
            onConfirm={() => { setSelfChecked(false); setConfirmStep(3); }}
            onCancel={() => setConfirmStep(1)}
          />
          <ConfirmDialog
            open={confirmStep === 3}
            step={3}
            totalSteps={3}
            title="自荐提醒"
            subjectLabel="待发布的神人"
            subjectValue={nickname.trim()}
            rules={[]}
            notice="本站不鼓励自荐上榜，本来就是为了娱乐，自荐如果只是为了满足虚荣心，大概率也是无人点赞，最后也只是给站长添加工作量，污染神人榜，无论哪个榜单都是"
            confirmText="我已阅读并理解，不是为自荐上榜"
            confirmLabel="确认发布"
            checked={selfChecked}
            onCheckedChange={setSelfChecked}
            onConfirm={submit}
            onCancel={() => setConfirmStep(2)}
          />
        </form>
      </div>
    </div>
  );
}
