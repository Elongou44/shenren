/** 人机验证已移除：开放社区无需验证，恒通过以保持调用方签名兼容。 */
export async function verifyTurnstile(_token: string): Promise<boolean> {
  return true;
}
