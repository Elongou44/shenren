import type { User } from "@prisma/client";

/** 开放社区：登录用户即可发布与互动，无冷却期、无封禁/禁言限制。 */
export function canPublish(_user: User): { ok: boolean; reason?: string } {
  return { ok: true };
}

/** 登录用户即可贴标签。 */
export function canTag(_user: User): { ok: boolean; reason?: string } {
  return { ok: true };
}
