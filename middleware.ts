import { NextRequest, NextResponse } from "next/server";

/**
 * 轻量中间件：仅把当前路径注入请求头（x-pathname），供服务端布局读取。
 * 反爬 / 限流 / 人机验证等防护默认不启用，按需自行加回。
 */
function nextWithPath(req: NextRequest) {
  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("x-pathname", req.nextUrl.pathname);
  return NextResponse.next({ request: { headers: requestHeaders } });
}

export function middleware(req: NextRequest) {
  return nextWithPath(req);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icon.svg|uploads/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
