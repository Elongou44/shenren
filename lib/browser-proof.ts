/** 浏览器证明（反爬）已移除：恒通过，返回稳定的匿名设备标识供流量统计去重。 */
export const BROWSER_PROOF_SCRIPT = "";
export function parseProof(_value?: string): { valid: boolean; deviceId: string } {
  return { valid: true, deviceId: "anon" };
}
