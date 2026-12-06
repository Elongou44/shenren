"use client";

import { useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n";

const SKIP_KEY = "shenren-welcome-skip-date";
const SESSION_KEY = "shenren-welcome-session-read";

/** 本地日期 YYYY-MM-DD（按用户设备时区），跨天自动失效 */
function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/**
 * 进站欢迎卡（轻松乐子向）：默认每个新会话展示一次，主文案是欢迎语，社区规则默认展开（可点标题收起）。
 * 基调：本站本质是乐子、娱乐——不摆威慑清单、不放「AI 自动封 IP」这类并无其实的文案。
 * 「开逛去」写 sessionStorage（本次会话不再弹）；「今日不再提示」按本地日期写 localStorage，次日恢复。
 */
export default function WelcomeNotice() {
  const { t } = useI18n();
  const [show, setShow] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let skip = false;
    try {
      skip =
        localStorage.getItem(SKIP_KEY) === todayKey() ||
        sessionStorage.getItem(SESSION_KEY) === "1";
    } catch {
      // 存储不可用时按默认行为：显示提示
    }
    if (!skip) setShow(true);
    setReady(true);
  }, []);

  function closeNotice(skipToday: boolean) {
    try {
      if (skipToday) localStorage.setItem(SKIP_KEY, todayKey());
      else sessionStorage.setItem(SESSION_KEY, "1");
    } catch { /* 忽略存储失败 */ }
    setShow(false);
  }

  if (!ready || !show) return null;

  return (
    <div data-testid="welcome-notice" className="veil-glass fixed inset-0 z-[100] flex items-center justify-center p-3 md:p-6">
      <div className="glass-panel card-comic glass-pop w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="flex-1 overflow-y-auto p-5 md:p-8">
          <span className="bg-marvel-yellow border-2 border-black px-3 py-1.5 font-comic text-sm inline-block -rotate-1 mb-4">
            {t("🎉 乐子角 · 欢迎光临")}
          </span>

          <h2 className="font-comic text-3xl md:text-4xl text-marvel-blue comic-title mb-2">
            {t("欢迎来到神人争锋")}
          </h2>
          <p className="font-comic text-xl md:text-2xl text-black leading-snug mb-2">
            {t("来，看看今天的抽象神人 👀")}
          </p>
          <p className="text-sm md:text-base text-gray-600 mb-5">
            {t("这里是漫威争锋玩家的快乐老家——看整活、看名场面、顺手点个赞，轻松一下就好。")}
          </p>

          {/* 社区规则默认展开，规则透明可见；点标题可收起 */}
          <details open className="welcome-rules border-2 border-black bg-marvel-paper cut-corner">
            <summary className="cursor-pointer font-comic text-base md:text-lg font-bold px-4 py-3 select-none">
              {t("📜 社区规则（点此收起）")}
            </summary>
            <div className="px-4 pb-4 pt-1 space-y-3 text-sm md:text-base border-t-2 border-dashed border-black/20">
              <section>
                <h3 className="font-comic text-lg text-marvel-blue-dark mb-1">{t("✅ 尽管玩")}</h3>
                <p className="text-gray-700 leading-relaxed">
                  {t("看神人榜、搜昵称、贴标签、发吐槽、赞踩互动，看到不合适的内容也可以提交删除申请，管理员会认真处理。")}
                </p>
              </section>
              <section>
                <h3 className="font-comic text-lg text-black mb-1">{t("🤝 几个小约定")}</h3>
                <p className="text-gray-700 leading-relaxed">
                  {t("昵称、标签、吐槽别碰政治色情、辱骂攻击和违法内容（统一过敏感词）；别开小号、刷屏灌水、恶意刷赞踩或上传违规图片。大家友善一点，乐子才能长久。")}
                </p>
              </section>
              <section>
                <p className="text-xs text-gray-600 leading-relaxed">
                  {t("本站为开源项目，仅供玩家交流娱乐，与任何第三方无关。")}
                </p>
              </section>
            </div>
          </details>
        </div>

        <div className="border-t-2 border-black bg-white px-5 py-3 md:px-8 flex flex-col gap-2.5">
          <div className="flex flex-col sm:flex-row items-center gap-3">
            <button
              data-testid="welcome-notice-ok"
              onClick={() => closeNotice(false)}
              className="btn-comic bg-marvel-red text-white px-8 py-2.5 font-comic text-lg w-full sm:w-auto"
            >
              {t("我已阅读，开逛去 👀")}
            </button>
            <button
              data-testid="welcome-notice-today"
              onClick={() => closeNotice(true)}
              className="btn-comic bg-white text-black border-2 border-black px-5 py-2 font-comic text-sm md:text-base w-full sm:w-auto hover:bg-marvel-energy transition-colors"
            >
              {t("🗓️ 今日不再提示")}
            </button>
          </div>
          <span className="text-xs text-gray-500 text-center sm:text-left">
            {t("本次会话不再弹出，重新进站仍会提醒；「今日不再提示」当天有效")}
          </span>
        </div>
      </div>
    </div>
  );
}
