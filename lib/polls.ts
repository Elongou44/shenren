/**
 * 公投议题配置（前后端共用，勿在客户端引入 prisma / 服务端专用模块）。
 * 每个议题一个 key，对应数据库 PollVote.pollKey；选项 value 存库，label 用于展示。
 */

export type PollOptionConfig = {
  value: string;   // 存库值，如 yes / no
  label: string;   // 中文文案
  labelEn: string; // 英文文案
  emoji: string;
};

export type PollConfig = {
  key: string;
  badge: string;        // 角标，如 📢 公投
  badgeEn: string;
  title: string;
  titleEn: string;
  description: string;
  descriptionEn: string;
  options: PollOptionConfig[];
  /** 是否仍在投票（false 时只读展示结果） */
  open: boolean;
};

export const POLLS: Record<string, PollConfig> = {
  "feature-vote": {
    key: "feature-vote",
    badge: "📢 社区投票",
    badgeEn: "📢 Community Poll",
    title: "你希望下一个上线的功能是什么？",
    titleEn: "Which feature should we build next?",
    description:
      "这是一条示例议题，用来演示公投功能怎么用。把下面的文案和选项换成你自己的问题即可，投票结果会按 PollVote 表统计。",
    descriptionEn:
      "This is a sample topic showing how the poll feature works. Replace the copy and options with your own question; results are aggregated from the PollVote table.",
    options: [
      { value: "gallery", label: "图片墙", labelEn: "Image gallery", emoji: "🖼️" },
      { value: "tag-page", label: "标签聚合页", labelEn: "Tag index page", emoji: "🏷️" },
    ],
    // 示例议题默认关闭：只读展示结果，不接收投票。
    // 复用方式：新增一项并设 open:true，再把 <PollBox pollKey="<key>" /> 挂到需要展示的页面。
    open: false,
  },
};

export function getPoll(key: string): PollConfig | undefined {
  return POLLS[key];
}
