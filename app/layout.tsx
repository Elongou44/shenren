import AiReviewWatchdog from "@/components/AiReviewWatchdog";
import AiCrawlerNotice from "@/components/AiCrawlerNotice";
import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import "./globals.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import WelcomeNotice from "@/components/WelcomeNotice";
import MessageToast from "@/components/MessageToast";
import MaintenanceGate from "@/components/MaintenanceGate";
import { I18nProvider, type Lang } from "@/lib/i18n";
import { ThemeProvider, type Theme } from "@/lib/theme";
import { getMaintenance } from "@/lib/maintenance";

export async function generateMetadata(): Promise<Metadata> {
  if (cookies().get("sz_lang")?.value === "en") {
    return {
      title: "Legend Rivals - Marvel Rivals Legends Board",
      description: "Record the legends of Marvel Rivals — skilled, trolling, and outrageous, all on Legend Rivals",
    };
  }
  return {
    title: "神人争锋 - 漫威争锋神人榜",
    description: "记录漫威争锋里的神人们，操作型、整活型、逆天型，尽在神人争锋",
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // 服务端读取语言 cookie，首屏即渲染正确语言，避免刷新时的中英闪烁
  const saved = cookies().get("sz_lang")?.value;
  const initialLang: Lang = saved === "en" ? "en" : "zh";
  const hasLangCookie = saved === "en" || saved === "zh";
  // 主题默认暗黑简洁，可切换；服务端读 cookie 避免首屏闪白
  const savedTheme = cookies().get("sz_theme")?.value;
  const initialTheme: Theme = savedTheme === "light" ? "light" : "dark";
  const hasThemeCookie = savedTheme === "light" || savedTheme === "dark";

  // 闭站维护：读取数据库状态。后台 /admin 路径豁免，保证管理员能进入后台关闭闭站。
  const pathname = headers().get("x-pathname") || "";
  const isAdminPath = pathname === "/admin" || pathname.startsWith("/admin/");
  const maintenance = await getMaintenance();
  const closed = maintenance.enabled && !isAdminPath;

  return (
    <html lang={initialLang === "en" ? "en" : "zh-CN"} data-theme={initialTheme}>
      <body className="min-h-screen flex flex-col">
        {/* 浏览器证明：body 首位同步执行，早于 hydration，保证首屏请求已携带证明。
            不依赖 IP / Turnstile，仅证明「执行过 JS」，不影响正常用户。 */}
        {/* 蜜罐链接：真人不可见也不会点，爬取链接的脚本会跟随并被标记 */}
        <a href="/api/_honeypot" aria-hidden="true" tabIndex={-1} rel="nofollow noopener"
           style={{ position: "absolute", left: "-9999px", width: 1, height: 1, overflow: "hidden" }}>
          .
        </a>
        {/* 面向 AI 爬虫的隐藏声明：开站/维护页均生效，不影响正常用户与 SEO */}
        <AiCrawlerNotice />
        {closed ? (
          <ThemeProvider initialTheme={initialTheme} hasThemeCookie={hasThemeCookie}>
            <I18nProvider initialLang={initialLang} hasLangCookie={hasLangCookie}>
              <MaintenanceGate title={maintenance.title} content={maintenance.content} titleEn={maintenance.titleEn} contentEn={maintenance.contentEn} />
            </I18nProvider>
          </ThemeProvider>
        ) : (
          <ThemeProvider initialTheme={initialTheme} hasThemeCookie={hasThemeCookie}>
            <I18nProvider initialLang={initialLang} hasLangCookie={hasLangCookie}>
              {/* 面向 AI 爬虫的隐藏声明：仅开站时输出，不影响正常用户与 SEO */}
              <AiCrawlerNotice />
              <Header />
              <main className="flex-1">{children}</main>
              <Footer />
              <WelcomeNotice />
              <MessageToast />
              <AiReviewWatchdog />
            </I18nProvider>
          </ThemeProvider>
        )}
      </body>
    </html>
  );
}
