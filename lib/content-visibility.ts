/** 内容可见性开关已移除：全部内容恒可见、标签恒为自由添加模式。 */
export type TagMode = "hidden" | "free" | "fixed";
export type ContentVisibility = {
  commentsVisible: boolean;
  introVisible: boolean;
  tagMode: TagMode;
};

export async function getContentVisibility(): Promise<ContentVisibility> {
  return { commentsVisible: true, introVisible: true, tagMode: "free" };
}
