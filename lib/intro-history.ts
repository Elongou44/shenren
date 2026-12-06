/** 审核追溯历史已移除：保留空实现以兼容调用方，不产生任何副作用。 */
export async function recordIntroVersion(_input: unknown): Promise<void> {
  return;
}
