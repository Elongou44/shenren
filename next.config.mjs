/** @type {import('next').NextConfig} */
const nextConfig = {
  // 图片上传到本地区域
  images: {
    domains: [],
  },
  // 编译产物目录可用 NEXT_DIST_DIR 覆盖，便于多实例并行时隔离缓存
  distDir: process.env.NEXT_DIST_DIR || ".next",
};

export default nextConfig;
