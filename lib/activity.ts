/** 行为日志审计已移除：保留空实现以兼容调用方，不记录任何数据。 */
export async function logActivity(_input: unknown): Promise<void> {
  return;
}
