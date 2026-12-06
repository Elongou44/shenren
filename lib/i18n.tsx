"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { en } from "./i18n-dict";

export type Lang = "zh" | "en";

const STORAGE_KEY = "sz_lang";
const COOKIE_KEY = "sz_lang";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365; // 1 年

type I18nCtx = {
  lang: Lang;
  setLang: (l: Lang) => void;
  toggle: () => void;
  /** 取当前语言的文案：中文原样返回；英文模式查字典，未命中则原样返回 */
  t: (key: string) => string;
};

/** 中文标点 → 英文标点，避免英文模式下残留全角符号 */
const PUNCT_MAP: Record<string, string> = {
  "：": ": ", "。": ".", "？": "?", "！": "!", "，": ", ", "、": ", ", "；": "; ",
  "（": " (", "）": ")", "「": "\"", "」": "\"", "《": "\"", "》": "\"", "【": "[", "】": "]",
};
function normalizePunct(s: string): string {
  let out = s;
  for (const [cn, en] of Object.entries(PUNCT_MAP)) out = out.split(cn).join(en);
  return out;
}

const Ctx = createContext<I18nCtx>({
  lang: "zh",
  setLang: () => {},
  toggle: () => {},
  t: (k) => k,
});

/** 把语言同时写入 localStorage 与 cookie（cookie 供服务端首屏读取，避免闪烁） */
function persistLang(l: Lang) {
  try {
    window.localStorage.setItem(STORAGE_KEY, l);
    document.cookie = `${COOKIE_KEY}=${l}; path=/; max-age=${COOKIE_MAX_AGE}; SameSite=Lax`;
  } catch {
    /* 存储不可用时忽略 */
  }
  if (typeof document !== "undefined") {
    document.documentElement.lang = l === "en" ? "en" : "zh-CN";
  }
}

export function I18nProvider({
  children,
  initialLang = "zh",
  hasLangCookie = true,
}: {
  children: React.ReactNode;
  initialLang?: Lang;
  hasLangCookie?: boolean;
}) {
  const [lang, setLangState] = useState<Lang>(initialLang);

  // 旧用户迁移：服务端没有语言 cookie 时，沿用 localStorage 里的旧偏好并补写 cookie。
  // 仅挂载时执行一次，之后的切换都走 cookie 优先。
  useEffect(() => {
    if (hasLangCookie) return;
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === "en" || saved === "zh") {
        setLangState(saved);
        persistLang(saved);
      }
    } catch {
      /* 忽略 */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 语言变化时同步 <html lang> 与 localStorage（首次也对齐）
  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = lang === "en" ? "en" : "zh-CN";
    }
    try {
      if (window.localStorage.getItem(STORAGE_KEY) !== lang) {
        window.localStorage.setItem(STORAGE_KEY, lang);
      }
    } catch {
      /* 忽略 */
    }
  }, [lang]);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    persistLang(l);
  }, []);

  const toggle = useCallback(() => {
    setLangState((prev) => {
      const next = prev === "zh" ? "en" : "zh";
      persistLang(next);
      return next;
    });
  }, []);

  const t = useCallback(
    (key: string) => {
      if (lang === "zh") return key;
      const direct = en[key];
      if (direct !== undefined) return normalizePunct(direct);
      // key 末尾带中文标点时，去掉标点查词典再补回对应英文标点
      // 这样调用方写 t("冻结原因：") 也能正确翻译为 "Reason: "
      const last = key.slice(-1);
      if (PUNCT_MAP[last]) {
        const base = key.slice(0, -1);
        if (en[base] !== undefined) return normalizePunct(en[base]) + PUNCT_MAP[last];
      }
      return normalizePunct(key);
    },
    [lang]
  );

  return <Ctx.Provider value={{ lang, setLang, toggle, t }}>{children}</Ctx.Provider>;
}

export function useI18n() {
  return useContext(Ctx);
}
