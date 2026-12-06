import { prisma } from "@/lib/db";

export type MaintenanceState = {
  enabled: boolean;
  title: string;
  content: string;
  titleEn: string;
  contentEn: string;
  updatedAt: string | null;
};

/** 读取闭站维护状态（单例，缺省=未开启）。服务端用，走 Prisma。 */
export async function getMaintenance(): Promise<MaintenanceState> {
  try {
    const m = await prisma.maintenanceMode.findUnique({ where: { id: "main" } });
    return {
      enabled: m?.enabled ?? false,
      title: m?.title ?? "维护小插曲",
      content: m?.content ?? "",
      titleEn: m?.titleEn ?? "",
      contentEn: m?.contentEn ?? "",
      updatedAt: m?.updatedAt?.toISOString() ?? null,
    };
  } catch {
    return { enabled: false, title: "维护小插曲", content: "", titleEn: "", contentEn: "", updatedAt: null };
  }
}
