# 构建阶段
FROM node:20-alpine AS builder
WORKDIR /app

# 依赖层单独缓存
COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npx prisma generate
RUN npm run build

# 运行阶段
FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0

COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/next.config.mjs ./next.config.mjs

# 首次启动自动建表（SQLite 无数据时会创建空库）
CMD ["sh", "-c", "npx prisma db push --skip-generate && npm run start"]

EXPOSE 3000
