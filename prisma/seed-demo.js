/* 演示数据：仅用于公网预览，正式上线前删除并重置数据库 */
const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");
const prisma = new PrismaClient();

const NICKNAMES = ["铁拳哥", "闪现大师", "一打五战神", "奶妈杀手", "彩笔本笔", "瞬移喷子", "超级兵之王", "嘴强王者"];
const TAG_SETS = [
  ["操作型", "细节怪", "输出怪", "逆天型"],
  ["整活型", "快乐源泉", "下饭"],
  ["意识流", "预判大师", "操作"],
  ["萌新", "成长型", "潜力股"],
  ["嘴强", "心态好", "娱乐"],
  ["狙击手", "准", "carry"],
  ["莽夫", "勇往直前", "输出"],
  ["战术大师", "指挥", "大局观"],
];
const COMMENTS = [
  "这波1v6真的看傻了，操作拉满！",
  "笑死，这走位太抽象了哈哈哈哈",
  "前期被压爆，后期直接起飞，剧本都不敢这么写",
  "这就是传说中的天赋型选手吗",
  "看完感觉我也能上分了（并没有）",
  "这意识，我玩十年都学不会",
];
const USERS = ["管理员", "吃瓜群众", "整活达人", "硬核玩家", "路人甲", "键盘侠"];

function daysAgo(n) { return new Date(Date.now() - n * 86400000); }

async function main() {
  // 清理
  await prisma.tagVote.deleteMany();
  await prisma.heroVote.deleteMany();
  await prisma.commentVote.deleteMany();
  await prisma.comment.deleteMany();
  await prisma.tag.deleteMany();
  await prisma.deleteRequest.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.hero.deleteMany();
  await prisma.session.deleteMany();
  await prisma.user.deleteMany();

  const pw = await bcrypt.hash("123456", 10);
  const users = [];
  for (let i = 0; i < USERS.length; i++) {
    users.push(await prisma.user.create({
      data: { username: USERS[i], passwordHash: pw, isAdmin: i === 0, registerIp: `10.0.0.${i + 1}`, createdAt: daysAgo(30 - i) },
    }));
  }

  const tagCreators = users;
  for (let i = 0; i < NICKNAMES.length; i++) {
    const hero = await prisma.hero.create({
      data: { nickname: NICKNAMES[i], creatorId: users[i % users.length].id, createdAt: daysAgo(20 - i * 2) },
    });
    // 标签（清洗掉非汉字占位，只留合法汉字）
    const tags = TAG_SETS[i].filter((t) => /^[\u4e00-\u9fa5]{1,6}$/.test(t));
    const tagRecords = [];
    for (let t = 0; t < tags.length; t++) {
      const rec = await prisma.tag.create({
        data: { name: tags[t], heroId: hero.id, creatorId: tagCreators[t % tagCreators.length].id, createdAt: daysAgo(18 - i) },
      });
      tagRecords.push(rec);
    }
    // 标签投票：随机 1~5 票，不同用户
    for (const tag of tagRecords) {
      const voters = users.slice(0, 1 + ((tag.name.length + i) % 5));
      for (const v of voters) {
        await prisma.tagVote.create({ data: { tagId: tag.id, userId: v.id } }).catch(() => {});
      }
    }
    // 神人赞踩
    for (let u = 0; u < users.length; u++) {
      const val = (u + i) % 3 === 0 ? -1 : 1;
      await prisma.heroVote.create({ data: { heroId: hero.id, userId: users[u].id, value: val } }).catch(() => {});
    }
    // 吐槽：前 5 个神人各配几条
    if (i < 5) {
      for (let c = 0; c < 2 + (i % 2); c++) {
        const comment = await prisma.comment.create({
          data: {
            content: COMMENTS[(i + c) % COMMENTS.length],
            heroId: hero.id,
            userId: users[(i + c + 1) % users.length].id,
            images: "[]",
            createdAt: daysAgo(10 - i - c),
          },
        });
        // 吐槽点赞
        for (let u = 0; u < (c + 2); u++) {
          await prisma.commentVote.create({ data: { commentId: comment.id, userId: users[u].id, value: 1 } }).catch(() => {});
        }
      }
    }
  }
  const counts = await Promise.all([
    prisma.user.count(), prisma.hero.count(), prisma.tag.count(), prisma.comment.count(),
  ]);
  console.log("演示数据已注入:", { 用户: counts[0], 神人: counts[1], 标签: counts[2], 吐槽: counts[3] });
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
