/** 限流已移除：恒不超限，保持调用方签名兼容。 */
export function isRateLimited(
  _key: string,
  _maxRequests: number,
  _windowMs: number
): boolean {
  return false;
}

export const RATE_LIMITS = {
  register: { max: 3, window: 60 * 60 * 1000 },
  login: { max: 10, window: 60 * 1000 },
  createHero: { max: 3, window: 24 * 60 * 60 * 1000 },
  createComment: { max: 10, window: 24 * 60 * 60 * 1000 },
  vote: { max: 60, window: 60 * 1000 },
  upload: { max: 50, window: 24 * 60 * 60 * 1000 },
  tag: { max: 30, window: 60 * 60 * 1000 },
  heroPick: { max: 30, window: 60 * 60 * 1000 },
  feedback: { max: 5, window: 24 * 60 * 60 * 1000 },
  feedbackReply: { max: 30, window: 60 * 60 * 1000 },
  suggestion: { max: 10, window: 24 * 60 * 60 * 1000 },
  poll: { max: 30, window: 60 * 60 * 1000 },
  heroRankComment: { max: 20, window: 24 * 60 * 60 * 1000 },
};
