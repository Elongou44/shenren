// 神人详情页共享数据类型（供主组件与各子组件引用，避免重复定义）

export type Tag = { id: string; name: string; votes: number; creatorName?: string | null };

// 预置标签（固定模式）：按榜单由管理员录入，用户点击计数
export type PresetTag = { id: string; name: string; votes: number; voted: boolean };

// 简介历史快照（仅管理员可见）：source 变更来源 / verdict 审核结论 / reviewFeedback 打回理由
export type IntroHistoryItem = {
  id: string;
  intro: string | null;
  introImages: string[];
  introReplayId: string | null;
  source: "publish" | "edit" | "recheck" | "adminApprove" | "adminReturn" | "backfill" | string;
  verdict: "pending" | "active" | "rejected" | "admin" | "reviewing" | string;
  reviewFeedback: string | null;
  actorName: string | null;
  createdAt: string;
};

export type Hero = {
  id: string;
  nickname: string;
  board: "red" | "black";
  creatorName: string | null; // 明牌时的发布者用户名，匿名为 null
  creatorIsAdmin: boolean;    // 发布者是否为站长
  creatorBanned?: boolean;     // 发布者是否已被永久封禁（前台提示，不暴露匿名身份）
  adminCreatorName?: string | null; // 管理员视角的真实发布者用户名（匿名也可见）
  createdAt: string;
  intro: string | null;
  introImages: string[];
  introReplayId: string | null;
  introVisible?: boolean;   // 简介可见性开关（管理员恒 true）：false 时隐藏简介展示/编辑入口
  commentsVisible?: boolean; // 吐槽可见性开关（管理员恒 true）：false 时隐藏吐槽区
  tagsVisible?: boolean;    // 兼容旧字段：false=隐藏标签（已由 tagMode 取代）
  tagMode?: "hidden" | "free" | "fixed"; // 标签三态：隐藏/自由添加/固定标签
  presetTags?: PresetTag[];  // 固定模式的预置标签（管理员恒空，走自由标签管理）
  frozen?: boolean;       // 管理员冻结：仅可浏览
  frozenReason?: string | null;
  frozenAt?: string | null;
  rectifyFrozen?: boolean; // 是否为「整改冻结」（区别于管理员手动冻结）：发布者本人可自助提交复核
  reviewStatus?: "active" | "pending" | "rejected" | "admin" | "reviewing"; // 发布前审核状态
  reviewFeedback?: string | null; // 打回/审核反馈（作者可见）
  likes: number;
  dislikes: number;
  net: number;
  hot: number;
  netRank?: number;   // 本榜净值排名（1 起）
  netTotal?: number;  // 本榜参与排名总数
  tags: Tag[];
  myTagCount?: number;  // 当前用户在该神人下已添加的标签数（上限 3）
  isOwner?: boolean;
  isCreator?: boolean;  // 当前用户是发布者：禁止自投票
  hasInteraction?: boolean;
  myVote?: number;
  adminVotes?: { username: string; value: number; createdAt: string }[] | null; // 管理员视角赞踩名单
  introHistory?: IntroHistoryItem[] | null; // 简介历史（仅管理员下发）
};

export type Comment = {
  id: string;
  content: string;
  images: string[];
  replayId: string | null;
  createdAt: string;
  userId: string;
  username: string;
  authorBanned?: boolean;  // 作者已被永久封禁
  folded?: boolean;
  foldReason?: string | null;
  likes: number;
  dislikes: number;
  myVote?: number;
};

export type Reply = {
  id: string;
  content: string;
  images: string[];
  commentId: string;
  parentId: string | null;
  createdAt: string;
  userId: string;
  username: string;
  authorBanned?: boolean;  // 作者已被永久封禁
  targetName: string | null;
};

export type Me = { id: string; isAdmin: boolean; username?: string } | null;
