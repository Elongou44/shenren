import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { isRateLimited, RATE_LIMITS } from "@/lib/ratelimit";
import { writeFile, mkdir } from "fs/promises";
import path from "path";
import { randomUUID } from "crypto";

const MAX_SIZE = 10 * 1024 * 1024; // 10MB
const ALLOWED = ["image/jpeg", "image/png", "image/gif", "image/webp"];

/** 按文件头魔数判定真实图片类型，不信任客户端声明的 MIME，防止伪装上传 */
function detectImageExt(buf: Buffer): string | null {
  if (buf.length < 12) return null;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpeg";
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 &&
      buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a) return "png";
  // GIF: GIF8
  if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38) return "gif";
  // WEBP: RIFF....WEBP
  if (buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") return "webp";
  return null;
}

/** 图片上传到 VPS 本地磁盘 */
export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "请先登录" }, { status: 401 });

    if (isRateLimited(`upload:${user.id}`, RATE_LIMITS.upload.max, RATE_LIMITS.upload.window)) {
      return NextResponse.json({ error: "今日图片上传配额已用完" }, { status: 429 });
    }

    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    if (!file) return NextResponse.json({ error: "没有文件" }, { status: 400 });

    if (!ALLOWED.includes(file.type)) {
      return NextResponse.json({ error: "仅支持 jpg/png/gif/webp 格式" }, { status: 400 });
    }
    if (file.size > MAX_SIZE) {
      return NextResponse.json({ error: "图片不能超过10MB" }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    // 以文件头魔数判定真实类型：拒绝 HTML/SVG/脚本等伪装文件
    const realExt = detectImageExt(buffer);
    if (!realExt) {
      return NextResponse.json({ error: "文件内容不是有效的图片" }, { status: 400 });
    }

    const filename = `${randomUUID()}.${realExt}`;
    const uploadDir = path.join(process.cwd(), "public", "uploads");
    await mkdir(uploadDir, { recursive: true });
    await writeFile(path.join(uploadDir, filename), buffer);

    return NextResponse.json({ ok: true, url: `/uploads/${filename}` });
  } catch (error) {
    console.error("上传失败", error);
    return NextResponse.json({ error: "上传失败" }, { status: 500 });
  }
}
