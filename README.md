# 神人争锋 · Shenren

一个用 Next.js 14 写的轻量角色卡社区：双榜单、楼中楼评论、标签投票、赞踩对抗、中英双语与明暗主题。适合作为小圈子社区的自托管底座，也可以直接当作 Next.js App Router + Prisma 的完整示例阅读。

[![CI](https://github.com/Elongou44/shenren/actions/workflows/ci.yml/badge.svg)](https://github.com/Elongou44/shenren/actions/workflows/ci.yml)

## 截图

仓库不附带界面截图：截图取自真实运行实例，会包含访客发布的昵称与吐槽。需要展示时，用演示数据启动自己的实例后再截图：

```bash
npm run db:init && npm run db:seed && npm run dev
```

## 功能

- **双榜单**：超神榜 / 热瓜榜，支持热度、时间、净值三种排序，昵称搜索，无限滚动，前三名领奖台
- **神人卡**：昵称（全网唯一）+ 简介 + 图片 + 对局录像 ID，可匿名或明牌发布
- **标签**：汉字标签自由添加与投票，同名合并、按票数排序
- **常用英雄**：给卡片关联英雄并投票
- **评论**：文字 + 图片，多层楼中楼，@ 提及，赞踩，作者自删
- **投票**：卡片与评论均可赞踩（互斥），红蓝对抗式进度条
- **用户系统**：注册登录、个人中心、站内消息、注销
- **社区组件**：意见箱、赞赏感谢墙、主题投票（示例议题，默认关闭）
- **体验**：中英双语、明暗主题、分享卡（qrcode）、SEO（sitemap / Open Graph / JSON-LD）

> 这是**无审核、无风控**的开放版本：注册后即可自由发布。不含举报、封禁、敏感词、人机验证等治理机制，部署到公网前请阅读 [SECURITY.md](SECURITY.md)。

## 技术栈

| 层 | 技术 |
|---|---|
| 框架 | Next.js 14（App Router）+ React 18 |
| 语言 | TypeScript（`strict`，无 `any`） |
| 样式 | Tailwind CSS（漫画风：红蓝撞色、网点纹理、切角卡片） |
| 数据库 | SQLite + Prisma ORM |
| 认证 | bcrypt 密码哈希 + jose JWT 会话（HttpOnly Cookie） |
| 存储 | 本地上传至 `public/uploads/` |
| 校验 | zod |

## 快速开始

```bash
npm install

cp .env.example .env      # 至少改掉 JWT_SECRET
npx prisma generate
npx prisma db push

npm run dev               # http://localhost:3000
```

可选：灌入演示数据

```bash
npm run db:seed
```

生产构建：

```bash
npm run build
npm run start
```

### Docker

```bash
docker build -t shenren .
docker run -d -p 3000:3000 \
  -e JWT_SECRET="$(openssl rand -base64 32)" \
  -e ADMIN_USERNAME=admin \
  -v "$PWD/data:/app/prisma" \
  shenren
```

容器首次启动会自动建表。`/app/prisma` 挂载出来，SQLite 文件才不会随容器销毁。

## 环境变量

| 变量 | 必填 | 说明 |
|---|---|---|
| `DATABASE_URL` | 是 | 默认 `file:./dev.db`（相对 `prisma/` 目录） |
| `JWT_SECRET` | 是 | 会话签名密钥，生产必须为随机长串 |
| `ADMIN_USERNAME` | 否 | 指定管理员账号名。不填时**首个注册用户**自动成为管理员 |
| `COOKIE_SECURE` | 否 | HTTPS 环境保持默认（生产为 `true`）；本地 http 调试可设 `false` |
| `NEXT_DIST_DIR` | 否 | 编译产物目录，多实例并行时用来隔离缓存 |

## 项目结构

```
app/
  page.tsx              首页榜单
  heroes/[id]/          卡片详情 + 分享图
  create/               发布
  login/ register/      登录注册
  settings/             个人中心
  hero-ranking/         英雄胜率榜
  feedback/ thanks/     意见箱 / 感谢墙
  api/                  Route Handlers
components/
  feed/                 榜单卡片
  detail/               详情区（评论、回复、标签）
lib/                    数据库、认证、校验、i18n
prisma/schema.prisma    数据模型
```

## 数据与隐私

仓库**不包含任何数据库文件或用户数据**，`.gitignore` 已覆盖 `*.db`、`*.db.bak-*`、`*.db-journal`、上传目录与运行时凭据。克隆后按上面的步骤用 `prisma db push` 生成空库即可。

如果你 fork 后要公开仓库，请先确认：

- `prisma/` 下没有任何 `.db` 或备份文件
- `public/uploads/` 没有真实用户上传的图片
- `.env` 与任何 `*.pem` / `*.key` 未入库

## 示例素材

`public/hero-avatars/` 中的角色图仅作版式演示，请自行替换为你拥有使用权的素材。仓库提供一个生成首字占位头像的脚本：

```bash
npm run avatars:placeholder        # 输出到 public/hero-avatars-placeholder/
```

名单在 `lib/heroes-roster.ts`，改完重跑脚本即可与名单对齐。

## 已知限制

- 无内容审核与举报处置，不适合直接开放注册的公众站点
- SQLite 单文件，写入并发有限；高流量请换 PostgreSQL
- 图片存本地磁盘，多实例部署需要共享存储或改对象存储
- 会话有效期 10 年，没有主动踢人与设备管理

## 部署

Nginx 反代、进程守护与备份说明见 [DEPLOY.md](DEPLOY.md)。

## 许可

[AGPL-3.0-or-later](LICENSE)。你可以自由使用、修改、分发；如果作为网络服务对外提供，需要公开修改后的源码。

游戏与角色相关内容版权归各自权利方所有，本项目与任何游戏官方无关。
