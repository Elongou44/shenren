/** 列表前端搜索/筛选通用工具（大小写不敏感，中文原样匹配） */

/** 关键词是否命中某一行的可搜索字段 */
export function matchKeyword(keyword: string, fields: (string | null | undefined)[]): boolean {
  if (!keyword) return true;
  const q = keyword.trim().toLowerCase();
  if (!q) return true;
  return fields.some((f) => typeof f === "string" && f.toLowerCase().includes(q));
}

/** 下拉筛选：值为 "all" 表示不筛选 */
export function matchSelect(value: string, target: string): boolean {
  return !value || value === "all" || value === target;
}
