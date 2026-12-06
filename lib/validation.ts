/** 内容格式校验（敏感词审核已移除）。 */

/** 标签：仅汉字，1-6 字 */
export function isValidTag(name: string): boolean {
  return /^[\u4e00-\u9fa5]{1,6}$/.test(name);
}
/** 神人昵称：1-20 字 */
export function isValidNickname(name: string): boolean {
  const trimmed = name.trim();
  return trimmed.length >= 1 && trimmed.length <= 20;
}
/** 吐槽文字：1-200 字 */
export function isValidComment(content: string): boolean {
  const trimmed = content.trim();
  return trimmed.length >= 1 && trimmed.length <= 200;
}
/** 意见内容：1-500 字 */
export function isValidFeedback(content: string): boolean {
  const trimmed = content.trim();
  return trimmed.length >= 1 && trimmed.length <= 500;
}

/** 站内上传图片 URL 白名单 */
const UPLOAD_URL_RE = /^\/uploads\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpeg|png|gif|webp)$/i;
export function isValidUploadUrl(url: unknown): url is string {
  return typeof url === "string" && UPLOAD_URL_RE.test(url);
}
export function isValidUploadImages(value: unknown, max = 9): value is string[] {
  return Array.isArray(value) && value.length <= max && value.every((u) => isValidUploadUrl(u));
}

// —— 以下为审核接口的空实现，保持调用方签名兼容 ——
export type SensitiveCategory = "abuse" | "porn" | "politics" | "illegal" | "negative" | "custom";
export const SENSITIVE_CATEGORIES: Record<SensitiveCategory, string> = {
  abuse: "辱骂攻击", porn: "色情低俗", politics: "政治敏感",
  illegal: "违法违禁", negative: "负能量", custom: "自定义",
};
export async function getSensitiveWords(): Promise<string[]> { return []; }
export function refreshSensitiveWords(): void {}
export async function checkSensitiveDetailed(_text: string): Promise<null> { return null; }
export async function checkSensitive(_text: string): Promise<null> { return null; }
export function sensitiveErrorMessage(_detail: unknown): string { return ""; }
