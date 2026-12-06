"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useI18n } from "@/lib/i18n";
import { useTheme } from "@/lib/theme";

type NavItem = {
  key: string;
  label: string;
  href?: string;
  onClick?: () => void;
  variant?: "link" | "primary" | "danger" | "adminmenu";
  badge?: number;
};

export default function Header() {
  const [user, setUser] = useState<{ username: string; isAdmin: boolean } | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [adminMenuOpen, setAdminMenuOpen] = useState(false);
  const adminMenuRef = useRef<HTMLDivElement | null>(null);
  const floatingRef = useRef<HTMLDivElement | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const [todoTotal, setTodoTotal] = useState(0);
  const [unreadCount, setUnreadCount] = useState(0);
  const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pathname = usePathname();
  const { lang, toggle, t } = useI18n();
  const { theme, toggle: toggleTheme } = useTheme();

  // 滚动后给顶栏加毛玻璃，顶部时保持纯白（漫画锐利感）
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const loadUser = useCallback(() => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    fetch("/api/auth/me", { signal: controller.signal, cache: "no-store" })
      .then(async (r) => {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      })
      .then((data) => {
        setUser(data.user ?? null);
        setAuthError(false);
        setLoading(false);
      })
      .catch(() => {
        setAuthError(true);
        setLoading(false);
      })
      .finally(() => clearTimeout(timeout));
    return controller;
  }, []);

  useEffect(() => {
    const controller = loadUser();
    const onAuthChanged = () => loadUser();
    window.addEventListener("auth-changed", onAuthChanged);
    return () => {
      controller.abort();
      window.removeEventListener("auth-changed", onAuthChanged);
      if (retryTimer.current) clearTimeout(retryTimer.current);
    };
  }, [loadUser, retryKey]);

  // 管理员待办数量（删除审核 + 待回意见），登录态/路由/后台处理后刷新
  const loadTodo = useCallback(() => {
    fetch("/api/admin/todo", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setTodoTotal(d?.total ?? 0))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!user?.isAdmin) { setTodoTotal(0); return; }
    loadTodo();
    // 后台处理待办后会派发该事件，立即刷新角标
    const onTodoChanged = () => loadTodo();
    window.addEventListener("admin-todo-changed", onTodoChanged);
    return () => window.removeEventListener("admin-todo-changed", onTodoChanged);
  }, [user?.isAdmin, pathname, loadTodo]);

  // 未读站内消息数：登录态/路由/设置页已读操作后刷新用户名角标
  const loadUnread = useCallback(() => {
    if (!user) { setUnreadCount(0); return; }
    fetch("/api/notifications/unread", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setUnreadCount(d?.count ?? 0))
      .catch(() => {});
  }, [user]);

  useEffect(() => {
    loadUnread();
    const onChanged = () => loadUnread();
    const onFocus = () => loadUnread();
    window.addEventListener("notifications-changed", onChanged);
    window.addEventListener("focus", onFocus);
    return () => {
      window.removeEventListener("notifications-changed", onChanged);
      window.removeEventListener("focus", onFocus);
    };
  }, [loadUnread, pathname]);

  // 路由变化后关闭移动端菜单与管理员下拉
  useEffect(() => { setMenuOpen(false); setAdminMenuOpen(false); }, [pathname]);

  // 点击下拉外部关闭管理员菜单
  useEffect(() => {
    if (!adminMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (adminMenuRef.current && !adminMenuRef.current.contains(e.target as Node)) setAdminMenuOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [adminMenuOpen]);

  // 点击悬浮菜单外部关闭（移动端）；touchstart 覆盖触屏，mousedown 覆盖桌面调试
  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: Event) => {
      if (floatingRef.current && !floatingRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("touchstart", onDown, { passive: true });
    document.addEventListener("mousedown", onDown);
    return () => {
      document.removeEventListener("touchstart", onDown);
      document.removeEventListener("mousedown", onDown);
    };
  }, [menuOpen]);

  function retry() {
    setLoading(true);
    setAuthError(false);
    setRetryKey((k) => k + 1);
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/";
  }

  function buildNav(): NavItem[] {
    const items: NavItem[] = [
      { key: "rank", label: t("榜单"), href: "/", variant: "link" },
      { key: "hero-ranking", label: t("排行榜"), href: "/hero-ranking", variant: "link" },
      { key: "thanks", label: `♥ ${t("感谢墙")}`, href: "/thanks", variant: "link" },
    ];
    if (loading) return items;
    if (authError) {
      items.push({ key: "retry", label: t("登录态异常·重试"), onClick: retry, variant: "danger" });
      items.push({ key: "login", label: t("登录"), href: "/login", variant: "link" });
      return items;
    }
    if (user) {
      items.push({ key: "create", label: t("发布神人"), href: "/create", variant: "link" });
      items.push({ key: "feedback", label: t("意见箱"), href: "/feedback", variant: "link" });
      if (user.isAdmin) {
        // 管理员专属入口收进「管理▾」下拉，避免顶栏 11 项挤在一行（窄屏溢出）
        items.push({ key: "adminmenu", label: t("管理"), variant: "adminmenu", badge: todoTotal });
      } else {
        // 普通用户的 AI 审核区入口保留在顶栏，不因管理员精简而误伤
        items.push({ key: "ai-review", label: t("🤖 AI 审核区"), href: "/ai-review", variant: "link" });
      }
      items.push({ key: "user", label: user.username, href: "/settings", variant: "link" });
      items.push({ key: "logout", label: t("退出"), onClick: logout, variant: "danger" });
    } else {
      items.push({ key: "login", label: t("登录"), href: "/login", variant: "link" });
      items.push({ key: "register", label: t("注册"), href: "/register", variant: "primary" });
    }
    return items;
  }

  const navItems = buildNav();
  const desktopLink = "text-black hover:bg-marvel-energy px-3 py-1.5 cut-corner transition-colors font-bold whitespace-nowrap text-base";
  const closeMenu = () => setMenuOpen(false);

  // 中英文切换按钮
  const langSwitch = (
    <button
      type="button"
      onClick={toggle}
      title={t(lang === "zh" ? "Switch to English" : "切换到中文")}
      aria-label={t(lang === "zh" ? "Switch to English" : "切换到中文")}
      className="flex items-center gap-1 border-2 border-black cut-corner px-2 py-1 font-comic text-sm font-bold bg-white hover:bg-marvel-energy transition-colors shrink-0"
    >
      <span className={lang === "zh" ? "bg-black text-marvel-energy px-1" : "text-black/50 px-1"}>中</span>
      <span className="text-black/40">/</span>
      <span className={lang === "en" ? "bg-black text-marvel-energy px-1" : "text-black/50 px-1"}>EN</span>
    </button>
  );

  // 明暗主题切换（默认暗黑，可切明亮简洁）
  const themeSwitch = (
    <button
      type="button"
      onClick={toggleTheme}
      title={t(theme === "dark" ? "切换到明亮模式" : "切换到暗黑模式")}
      aria-label={t(theme === "dark" ? "切换到明亮模式" : "切换到暗黑模式")}
      className="flex items-center justify-center w-8 h-8 border-2 border-black cut-corner bg-white hover:bg-marvel-energy transition-colors shrink-0 font-comic text-base"
    >
      {theme === "dark" ? "☀" : "☾"}
    </button>
  );

  // 待办角标：红色切角小方块，>99 显示 99+
  function TodoBadge({ count, mobile = false }: { count?: number; mobile?: boolean }) {
    if (!count || count <= 0) return null;
    return (
      <span
        className={`inline-flex items-center justify-center bg-marvel-red text-white font-comic border-2 border-black shadow-[2px_2px_0_0_#0a0a0a] leading-none ${
          mobile ? "min-w-[24px] h-6 px-1 text-xs" : "min-w-[20px] h-5 px-1 text-[11px] absolute z-10 -top-1.5 -right-2"
        }`}
        style={{ clipPath: "polygon(4px 0, 100% 0, 100% calc(100% - 4px), calc(100% - 4px) 100%, 0 100%, 0 4px)" }}
        aria-label={`${count} ${t("项待办")}`}
      >
        {count > 99 ? "99+" : count}
      </span>
    );
  }

  // 未读消息角标：蓝色切角小方块，>99 显示 99+
  function MsgBadge({ count, mobile = false }: { count?: number; mobile?: boolean }) {
    if (!count || count <= 0) return null;
    return (
      <span
        className={`inline-flex items-center justify-center bg-marvel-blue text-white font-comic border-2 border-black shadow-[2px_2px_0_0_#0a0a0a] leading-none ${
          mobile ? "min-w-[20px] h-5 px-1 text-[11px]" : "min-w-[20px] h-5 px-1 text-[11px] absolute z-10 -top-2 -right-3"
        }`}
        style={{ clipPath: "polygon(4px 0, 100% 0, 100% calc(100% - 4px), calc(100% - 4px) 100%, 0 100%, 0 4px)" }}
        aria-label={`${count} ${t("未读消息")}`}
      >
        {count > 99 ? "99+" : count}
      </span>
    );
  }

  // 管理员下拉内的子项（仅管理员可见）
  const adminSubItems: NavItem[] = [
    { key: "ai-review", label: t("🤖 AI 审核区"), href: "/ai-review", variant: "link" },
    { key: "admin", label: t("管理后台"), href: "/admin", variant: "link", badge: todoTotal },
    { key: "logs", label: t("行为日志"), href: "/logs", variant: "link" },
  ];

  // 桌面端单个导航项渲染
  function renderDesktop(item: NavItem) {
    if (item.variant === "adminmenu") {
      return (
        <div key={item.key} className="relative z-10" ref={adminMenuRef}>
          <button
            type="button"
            onClick={() => setAdminMenuOpen((v) => !v)}
            aria-expanded={adminMenuOpen}
            className={`${desktopLink} flex items-center gap-1.5`}
          >
            {item.label} <span className="text-[10px] leading-none">▾</span>
          </button>
          {!!item.badge && <TodoBadge count={item.badge} />}
          {adminMenuOpen && (
            <div className="absolute top-full right-0 mt-1 z-[60] w-44 bg-white border-2 border-black cut-corner shadow-[5px_5px_0_0_#0a0a0a] py-1.5 font-comic">
              {adminSubItems.map((sub) => (
                <Link
                  key={sub.key}
                  href={sub.href!}
                  onClick={() => setAdminMenuOpen(false)}
                  className="flex items-center justify-between gap-2 px-3 py-2 text-sm font-bold text-black hover:bg-marvel-energy transition-colors"
                >
                  <span>{sub.label}</span>
                  {!!sub.badge && (
                    <span className="min-w-[20px] h-5 px-1 inline-flex items-center justify-center bg-marvel-red text-white text-[11px] border border-black">
                      {sub.badge > 99 ? "99+" : sub.badge}
                    </span>
                  )}
                </Link>
              ))}
            </div>
          )}
        </div>
      );
    }
    if (item.variant === "primary") {
      return <Link key={item.key} href={item.href!} className="btn-comic bg-marvel-energy px-4 py-1.5 text-base whitespace-nowrap">{item.label}</Link>;
    }
    if (item.variant === "danger") {
      if (item.onClick) return <button key={item.key} onClick={item.onClick} className="text-marvel-red font-bold px-3 py-1.5 cut-corner hover:bg-marvel-yellow whitespace-nowrap text-base">↻ {item.label}</button>;
      return <button key={item.key} className={`btn-comic bg-black text-white px-4 py-1.5 text-base whitespace-nowrap`}>{item.label}</button>;
    }
    if (item.key === "user") {
      return (
        <span key={item.key} className="relative inline-flex">
          <Link href={item.href!} className="flex items-center gap-2 bg-black text-marvel-energy px-3 py-1.5 cut-corner font-bold whitespace-nowrap hover:bg-neutral-800 transition-colors">
            <span className="w-2.5 h-2.5 bg-marvel-red rounded-full shadow-[0_0_0_2px_#fff]" />
            {item.label}
          </Link>
          <MsgBadge count={unreadCount} />
        </span>
      );
    }
    if (item.onClick) {
      return <button key={item.key} onClick={item.onClick} className="btn-comic bg-marvel-red text-white px-4 py-1.5 text-base whitespace-nowrap">{item.label}</button>;
    }
    if (item.badge) {
      return (
        <span key={item.key} className="relative inline-flex">
          <Link href={item.href!} className={desktopLink}>
            {item.label}
          </Link>
          <TodoBadge count={item.badge} />
        </span>
      );
    }
    return <Link key={item.key} href={item.href!} className={desktopLink}>{item.label}</Link>;
  }

  // 移动端菜单项渲染
  function renderMobile(item: NavItem) {
    const base = "flex items-center gap-2.5 px-3.5 py-2 cut-corner border-2 border-black font-comic text-lg transition-all active:translate-x-[2px] active:translate-y-[2px]";
    if (item.variant === "adminmenu") {
      // 移动端下拉菜单空间充足，直接把管理员三个入口平铺，避免二次点击
      return (
        <div key={item.key} className="flex flex-col gap-1.5">
          <p className="text-xs font-bold text-marvel-red px-1 mt-1">{t("管理")}</p>
          {adminSubItems.map((sub) => (
            <Link key={sub.key} href={sub.href!} onClick={closeMenu} className={`${base} floating-menu-item hover:bg-marvel-yellow`}>
              <span className="text-marvel-red">▸</span>{sub.label}
            </Link>
          ))}
        </div>
      );
    }
    if (item.key === "user") {
      return (
        <Link key={item.key} href={item.href!} onClick={closeMenu} className={`${base} relative bg-marvel-energy shadow-[3px_3px_0_0_#0a0a0a]`}>
          <span className="text-marvel-red">▸</span>{item.label}
          <MsgBadge count={unreadCount} mobile />
        </Link>
      );
    }
    if (item.variant === "danger" || item.onClick) {
      return (
        <button key={item.key} onClick={() => { item.onClick?.(); closeMenu(); }} className={`${base} bg-marvel-red text-white shadow-[3px_3px_0_0_#0a0a0a]`}>
          <span>▸</span>{item.label}
        </button>
      );
    }
    if (item.variant === "primary") {
      return (
        <Link key={item.key} href={item.href!} onClick={closeMenu} className={`${base} bg-marvel-yellow shadow-[3px_3px_0_0_#0a0a0a]`}>
          <span className="text-marvel-red">▸</span>{item.label}
        </Link>
      );
    }
    return (
      <Link key={item.key} href={item.href!} onClick={closeMenu} className={`${base} floating-menu-item hover:bg-marvel-yellow`}>
        <span className="text-marvel-red">▸</span>{item.label}
        {item.badge
          ? <TodoBadge count={item.badge} mobile />
          : null}
      </Link>
    );
  }

  return (
    <>
      <header className={`border-b-4 border-black sticky top-0 z-50 relative transition-shadow duration-300 ${scrolled ? "header-glass shadow-[0_6px_18px_rgba(10,10,10,0.18)]" : "bg-white"}`}>
        {/* 扫光层独立裁剪，避免 overflow:hidden 裁掉层级 */}
        <div className="header-sweep" aria-hidden="true" />
        <div className="max-w-6xl mx-auto px-3 md:px-4 py-2.5 md:py-3 flex items-center justify-between gap-3">
          <Link href="/" onClick={closeMenu} className="flex items-center gap-1.5 md:gap-2 group shrink-0 whitespace-nowrap">
            <span className="bg-black text-marvel-energy font-comic text-2xl md:text-2xl px-2.5 md:px-3 py-1 cut-corner transform -rotate-3 group-hover:rotate-0 transition-transform">
              {lang === "zh" ? "神人" : "LEGEND"}
            </span>
            <span className="text-black font-comic text-2xl md:text-3xl comic-title-tight">
              {lang === "zh" ? "争锋" : "RIVALS"}
            </span>
          </Link>

          {/* 桌面端水平导航 */}
          <nav className="hidden md:flex items-center gap-1 lg:gap-2 text-sm md:text-base">
            {loading ? <span className="text-black/50 px-2">{t("加载中...")}</span> : navItems.map(renderDesktop)}
            {themeSwitch}
            {langSwitch}
          </nav>

          {/* 移动端：用户名徽章（菜单入口已改为右下角悬浮圆钮） */}
          {!loading && !authError && user && (
            <div className="flex md:hidden items-center shrink-0">
              <span className="relative flex items-center gap-1 bg-black text-marvel-energy font-comic text-sm px-2 py-1 cut-corner max-w-[130px]">
                <span className="truncate">{user.username}</span>
                <MsgBadge count={unreadCount} mobile />
              </span>
            </div>
          )}
        </div>
        <div className="energy-bar" />
      </header>

      {/* 移动端悬浮圆形菜单按钮（右下角，点一下拉出、再点收回） */}
      <div className="md:hidden" ref={floatingRef}>
        {/* 菜单面板：从圆钮上方向上展开 */}
        {menuOpen && (
          <div
            className="fixed bottom-[88px] left-3 right-3 z-[95] max-h-[calc(100dvh-150px)] overflow-y-auto overscroll-contain floating-menu-surface border-4 cut-corner shadow-[6px_6px_0_0_#0a0a0a] px-3 py-3"
            data-testid="floating-menu-panel"
          >
            <div className="flex items-center justify-between mb-2 px-0.5">
              <span className="font-comic text-sm font-bold text-black/50">{t("菜单")}</span>
              <span className="text-[11px] text-black/50">{t("点击按钮收起")}</span>
            </div>
            <nav className="flex flex-col gap-1.5">
              {loading ? <div className="text-black/50 px-4 py-2 font-comic text-lg">{t("加载中...")}</div> : navItems.map(renderMobile)}
              <div className="px-1.5 py-2 flex items-center gap-2">{themeSwitch}{langSwitch}</div>
            </nav>
          </div>
        )}

        {/* 文字标签：消除「三条线=菜单」的认知门槛，收起时显示在圆钮左侧 */}
        {!menuOpen && (
          <span className="pointer-events-none fixed bottom-[34px] right-[76px] z-[80] bg-black text-marvel-energy font-comic text-xs px-2 py-1 cut-corner shadow-[2px_2px_0_0_#e62429]">
            {t("菜单")}
          </span>
        )}

        {/* 圆形悬浮按钮：漫威红底 + 粗黑描边 + 硬阴影 + 能量黄图标 */}
        <button
          type="button"
          aria-label={menuOpen ? t("收起菜单") : t("打开菜单")}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((v) => !v)}
          data-testid="floating-menu-button"
          className="fixed bottom-5 right-4 z-[95] w-16 h-16 rounded-full bg-marvel-red border-[3px] border-black shadow-[4px_4px_0_0_#0a0a0a] flex flex-col items-center justify-center gap-[5px] active:translate-x-[2px] active:translate-y-[2px] active:shadow-[2px_2px_0_0_#0a0a0a] transition-all"
        >
          <span className={`block w-6 h-[3px] bg-marvel-energy transition-transform duration-200 ${menuOpen ? "translate-y-[8px] rotate-45" : ""}`} />
          <span className={`block w-6 h-[3px] bg-marvel-energy transition-opacity duration-200 ${menuOpen ? "opacity-0" : ""}`} />
          <span className={`block w-6 h-[3px] bg-marvel-energy transition-transform duration-200 ${menuOpen ? "-translate-y-[8px] -rotate-45" : ""}`} />
        </button>
      </div>
    </>
  );
}
