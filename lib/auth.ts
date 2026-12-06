import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { randomUUID } from "crypto";
import { prisma } from "./db";

const SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET || "shenren-zhengfeng-default-secret-change-me"
);
const COOKIE_NAME = "sz_token";

/** 密码哈希 */
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

/** 校验密码 */
export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

/** 签发 token（永久登录：10 年）
 *  加入随机 jti，确保同一用户同一秒内多次登录也生成不同 token，
 *  避免 Session.token 唯一约束冲突 */
export async function signToken(userId: string): Promise<string> {
  return new SignJWT({ userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("10y")
    .setJti(randomUUID())
    .sign(SECRET);
}

/** 验证 token */
export async function verifyToken(token: string): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, SECRET);
    return (payload.userId as string) ?? null;
  } catch {
    return null;
  }
}

/** 创建会话（写数据库 + 设置 cookie） */
export async function createSession(userId: string): Promise<string> {
  const token = await signToken(userId);
  const expiresAt = new Date(Date.now() + 10 * 365 * 24 * 60 * 60 * 1000);
  await prisma.session.create({
    data: { token, userId, expiresAt },
  });
  // secure 由环境变量控制：生产 HTTPS 环境设为 true；
  // 本地用 next start 预览（http）时设为 false，否则 cookie 无法发送
  const secure =
    process.env.COOKIE_SECURE !== undefined
      ? process.env.COOKIE_SECURE === "true"
      : process.env.NODE_ENV === "production";
  cookies().set(COOKIE_NAME, token, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    maxAge: 10 * 365 * 24 * 60 * 60,
  });
  return token;
}

/** 获取当前登录用户 */
export async function getCurrentUser() {
  const token = cookies().get(COOKIE_NAME)?.value;
  if (!token) return null;
  const userId = await verifyToken(token);
  if (!userId) return null;
  // 确认会话在库中有效
  const session = await prisma.session.findUnique({ where: { token } });
  if (!session || session.expiresAt < new Date()) return null;
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return null;
  return user;
}

/** 销毁会话 */
export async function destroySession() {
  const token = cookies().get(COOKIE_NAME)?.value;
  if (token) {
    await prisma.session.deleteMany({ where: { token } });
  }
  cookies().delete(COOKIE_NAME);
}
