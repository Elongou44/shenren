// 时间格式化工具（纯函数，无 React 依赖）

/** 相对时间：刚刚 / N分钟前 / N小时前 / N天前。tr 为可选翻译函数 */
export function timeAgo(dateStr: string, tr: (k: string) => string = (k) => k) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return tr("刚刚");
  if (min < 60) return `${min}${tr("分钟前")}`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h}${tr("小时前")}`;
  const d = Math.floor(h / 24);
  return `${d}${tr("天前")}`;
}

/** 绝对时间：本地化的完整时间戳 */
export function absoluteTime(dateStr: string) {
  return new Date(dateStr).toLocaleString("zh-CN");
}
