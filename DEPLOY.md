# 神人争锋 — 部署文档

## 〇、先决条件

- 一台 VPS（建议 1核1G 以上，Ubuntu 22.04）
- 一个域名（初期可用 workers.dev，后期建议买便宜域名接入 Cloudflare 完整防护）
- Node.js 20+ 

---

## 一、本地运行（开发/测试）

```bash
# 1. 进入项目
cd shenren-zhengfeng

# 2. 安装依赖
npm install

# 3. 复制环境变量（开发期可不改，密钥留空会放行人机验证）
cp .env.example .env.local

# 4. 初始化数据库
npx prisma generate
npx prisma db push

# 5. 启动
npm run dev
```

访问 `http://localhost:3000`。

> ⚠️ **重要**：网站上线后，**第一个注册的人自动成为管理员**。请用你自己的账号第一时间注册！

---

## 二、生产环境部署（VPS + PM2 + Nginx）

### 1. 安装 Node.js 20
```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs
```

### 2. 上传项目
```bash
# 用 scp 或 git 把项目放到 /var/www/shenren
sudo mkdir -p /var/www
cd /var/www
git clone <你的仓库地址> shenren-zhengfeng
cd shenren-zhengfeng
```

### 3. 配置环境变量
```bash
cp .env.example .env.local
nano .env.local
```
必须修改：
- `JWT_SECRET`：改成一个长随机字符串（可用 `openssl rand -base64 32` 生成）
- `TURNSTILE_SECRET_KEY` 和 `NEXT_PUBLIC_TURNSTILE_SITEKEY`：填入 Cloudflare Turnstile 密钥（见第五节）

### 4. 安装依赖并构建
```bash
npm install
npx prisma generate
npx prisma db push
npm run build
```

### 5. 用 PM2 守护进程
```bash
sudo npm install -g pm2
pm2 start npm --name "shenren" -- start
pm2 save
pm2 startup   # 按提示执行生成的命令，实现开机自启
```

### 6. 配置 Nginx 反向代理
```bash
sudo apt install -y nginx
sudo nano /etc/nginx/sites-available/shenren
```
填入：
```nginx
server {
    listen 80;
    server_name 你的域名;

    client_max_body_size 12M;   # 允许10MB图片上传

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_cache_bypass $http_upgrade;
    }
}
```
```bash
sudo ln -s /etc/nginx/sites-available/shenren /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl restart nginx
```

### 7. 配置 HTTPS（Let's Encrypt 免费证书）
```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d 你的域名
```

---

## 三、Cloudflare 接入（隐藏源站 IP + 防护）

> 初期用 workers.dev 免费域名时，可用 Cloudflare Worker 反代隐藏源站；后期买了域名，直接把域名 NS 改到 Cloudflare。

### 方案 A：已有自己的域名（推荐）
1. 在 Cloudflare 添加站点，把域名的 NS 改成 CF 提供的
2. DNS 添加 A 记录指向 VPS IP，**开启"代理状态"（橙色云朵）**
3. 这样源站 IP 被隐藏，访客看到的是 CF 的 IP
4. 在 CF 防火墙可配置限流规则、WAF、IP规则等

### 方案 B：workers.dev 免费域名（临时方案）
用 Cloudflare Worker 做反代隐藏源站：
1. 在 CF 控制台创建一个 Worker，代码：
```js
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    url.host = "你的VPS公网IP";           // 或源站域名
    url.protocol = "http:";
    const headers = new Headers(request.headers);
    headers.set("CF-Connecting-IP", request.headers.get("CF-Connecting-IP") || request.headers.get("X-Forwarded-For") || "");
    return fetch(url, { headers, method: request.method, body: request.body });
  }
};
```
2. Worker 部署后得到 `xxx.workers.dev` 域名，用它访问
3. 注意：workers.dev 无法用自定义 WAF/边缘限流规则（应用层的限流仍然生效）

---

## 四、防滥用机制说明

**开源版实际包含：**

- 参数校验（zod）与输入长度限制
- 昵称 / 内容基础过滤（`lib/listfilter.ts`）
- 内容去重、防重复提交
- bcrypt 密码哈希 + HttpOnly 会话 Cookie

**开源版不包含（如需请自行实现）：**

- 全局限流与 IP 维度限流（`middleware.ts` 只注入路径，未做限流）
- 注册 IP 限制、新号冷却期、每日配额
- 人机验证（`lib/turnstile.ts` 恒返回 `true`，保留函数签名仅为兼容调用方）
- 敏感词库、IP 黑名单、登录失败锁定
- 内容审核与举报处置

> 因此这份代码不适合直接开放注册。建议至少在反向代理层加限流（Nginx `limit_req` / Cloudflare Rate Limiting），并按需补上人机验证。
>
> 配置 CF 橙色云朵后，真实访客 IP 取自 `CF-Connecting-IP` 请求头。

---

## 五、常用运维命令

```bash
# 查看服务状态
pm2 status
pm2 logs shenren

# 重启服务
pm2 restart shenren

# 数据库备份（SQLite 是单文件）
cp /var/www/shenren/prisma/dev.db /备份路径/dev.db-$(date +%F)

# 查看数据库
npx prisma studio
```

---

## 六、注意事项

1. **第一时间注册管理员账号**：在 `.env` 设 `ADMIN_USERNAME`，再用该用户名注册
2. **修改 JWT_SECRET**，否则有安全风险
3. 图片存本地 `public/uploads/`，注意磁盘空间；如不够可迁 Cloudflare R2
4. 应用限流是内存实现，若将来多实例部署需换 Redis
