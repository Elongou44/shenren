/** 冻结公示已移除：恒返回空列表。 */
export type FrozenItem = Record<string, never>;
export async function getFrozenHeroes(): Promise<FrozenItem[]> { return []; }
