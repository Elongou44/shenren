// 榜单列表共享数据类型（供主组件与卡片子组件引用）

export type HotComment = {
  id: string;
  content: string;
  likes: number;
  dislikes: number;
};

export type HeroData = {
  id: string;
  nickname: string;
  board: "red" | "black";
  frozen?: boolean;
  intro: string | null;
  creatorName: string | null; // 明牌时的发布者用户名，匿名为 null
  creatorIsAdmin: boolean;    // 发布者是否为站长
  creatorBanned?: boolean;
  createdAt: string;
  likes: number;
  dislikes: number;
  myVote: number;          // 当前登录用户对该神人的投票：1=赞 / -1=踩 / 0=未投或已取消
  isCreator: boolean;      // 当前登录用户是否就是该神人的发布者（自荐禁投）
  net: number;
  hot: number;
  commentCount: number;
  tags: { id: string; name: string; votes: number }[];
  totalTags: number;
  hotComment: HotComment | null;
  // 内容可见性开关（管理员恒 true）：为 false 时卡片不渲染对应内容
  introVisible?: boolean;
  commentsVisible?: boolean;
  tagsVisible?: boolean;
  tagMode?: "hidden" | "free" | "fixed";
};
