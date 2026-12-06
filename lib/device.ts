"use client";

/**
 * 一人一账号：设备令牌 + 浏览器指纹（仅客户端使用）
 * ------------------------------------------------------------------
 * 公网网关部署拿不到真实访客 IP，因此改用客户端标识做「每台设备一个账号」：
 *   - deviceId：随机 UUID，存 localStorage，作为稳定令牌；
 *   - fingerprint：由多项浏览器环境特征计算的哈希，不含 deviceId。
 *
 * 双因子的意义：
 *   清掉 localStorage 后 deviceId 会变，但指纹仍在 → 后端按指纹仍能识别为同一设备；
 *   换浏览器/无痕模式则指纹与令牌都会变 → 属于方案已知边界（见 DEVELOPMENT.md 4.14）。
 * 所有计算在前端完成，仅把令牌与哈希提交后端，不上传原始环境信息。
 */

const DEVICE_KEY = "sz_device_id";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** 生成符合 v4 格式的 UUID（优先用原生 crypto.randomUUID） */
function makeUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  // 兼容不支持 randomUUID 的环境
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/** 读取（或首次生成并持久化）本地设备令牌 */
export function getDeviceId(): string {
  let id = "";
  try {
    id = localStorage.getItem(DEVICE_KEY) || "";
  } catch {
    // 存储不可用（隐私模式等）：本次生成一个临时令牌
  }
  if (!UUID_RE.test(id)) {
    id = makeUuid();
    try {
      localStorage.setItem(DEVICE_KEY, id);
    } catch {
      // 忽略：临时令牌本次仍可用
    }
  }
  return id;
}

/** 对字符串做 SHA-256，返回 64 位十六进制；不支持 Web Crypto 时降级为同步哈希 */
async function sha256(text: string): Promise<string> {
  if (typeof crypto !== "undefined" && crypto.subtle?.digest) {
    try {
      const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
      return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
    } catch {
      // 落到下面的降级实现
    }
  }
  // 非安全上下文（http）降级：FNV-1a 变体，拼两段降低碰撞
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 + c + i, 0x85ebca6b) >>> 0;
  }
  return h1.toString(16).padStart(8, "0") + h2.toString(16).padStart(8, "0");
}

/**
 * 计算浏览器指纹：多项环境特征的哈希。
 * 注意：绝不包含 deviceId（否则清 localStorage 后指纹也变，失去兜底意义）。
 * canvas 绘制用于区分同配置设备；读取失败时跳过该项，避免误伤。
 */
export async function getFingerprint(): Promise<string> {
  const parts: string[] = [];
  try {
    parts.push(navigator.userAgent || "");
    parts.push(navigator.language || "");
    parts.push(String(navigator.languages?.join(",") || ""));
    parts.push(`${screen.width}x${screen.height}x${screen.colorDepth}`);
    parts.push(String(new Date().getTimezoneOffset()));
    parts.push((navigator as Navigator & { deviceMemory?: number }).deviceMemory ? String((navigator as Navigator & { deviceMemory?: number }).deviceMemory) : "");
    parts.push(String(navigator.hardwareConcurrency || ""));
    try {
      parts.push(Intl.DateTimeFormat().resolvedOptions().timeZone || "");
    } catch { /* 忽略 */ }

    // canvas 指纹：同一环境渲染结果稳定，不同环境通常不同
    try {
      const canvas = document.createElement("canvas");
      canvas.width = 280;
      canvas.height = 60;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.textBaseline = "top";
        ctx.font = "16px Arial";
        ctx.fillStyle = "#ffd400";
        ctx.fillRect(0, 0, 280, 60);
        ctx.fillStyle = "#e62429";
        ctx.fillText("shenren-fp", 2, 2);
        parts.push(canvas.toDataURL());
      }
    } catch { /* canvas 被禁用时跳过 */ }
  } catch {
    // 极端环境读取失败：留空，仍由已有部分计算
  }
  return sha256(parts.join("||"));
}
