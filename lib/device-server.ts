/** 设备指纹/一人一账号校验已移除：恒不冲突，保持调用方签名兼容。 */
export async function findUserByDevice(): Promise<null> { return null; }
export async function checkDeviceConflict(_input: unknown): Promise<{ conflict: boolean }> {
  return { conflict: false };
}
