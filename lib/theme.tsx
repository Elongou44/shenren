"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";

export type Theme = "dark" | "light";

const STORAGE_KEY = "sz_theme";
const COOKIE_KEY = "sz_theme";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365; // 1 年

type ThemeCtx = {
  theme: Theme;
  setTheme: (t: Theme) => void;
  toggle: () => void;
};

const Ctx = createContext<ThemeCtx>({
  theme: "dark",
  setTheme: () => {},
  toggle: () => {},
});

function persist(t: Theme) {
  try {
    window.localStorage.setItem(STORAGE_KEY, t);
    document.cookie = `${COOKIE_KEY}=${t}; path=/; max-age=${COOKIE_MAX_AGE}; SameSite=Lax`;
  } catch {
    /* 存储不可用时忽略 */
  }
  if (typeof document !== "undefined") {
    document.documentElement.dataset.theme = t;
  }
}

export function ThemeProvider({
  children,
  initialTheme = "dark",
  hasThemeCookie = true,
}: {
  children: React.ReactNode;
  initialTheme?: Theme;
  hasThemeCookie?: boolean;
}) {
  const [theme, setThemeState] = useState<Theme>(initialTheme);

  // 旧用户迁移：无 cookie 时沿用 localStorage 旧偏好并补写 cookie
  useEffect(() => {
    if (hasThemeCookie) return;
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === "dark" || saved === "light") {
        setThemeState(saved);
        persist(saved);
      }
    } catch {
      /* 忽略 */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (typeof document !== "undefined") document.documentElement.dataset.theme = theme;
    try {
      if (window.localStorage.getItem(STORAGE_KEY) !== theme) window.localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      /* 忽略 */
    }
  }, [theme]);

  const setTheme = useCallback((t: Theme) => {
    setThemeState(t);
    persist(t);
  }, []);

  const toggle = useCallback(() => {
    setThemeState((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      persist(next);
      return next;
    });
  }, []);

  return <Ctx.Provider value={{ theme, setTheme, toggle }}>{children}</Ctx.Provider>;
}

export function useTheme() {
  return useContext(Ctx);
}
