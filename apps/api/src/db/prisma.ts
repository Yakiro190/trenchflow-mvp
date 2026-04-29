import { PrismaClient } from "@prisma/client";

let prismaClient: PrismaClient | null = null;

export function getPrismaClient(): PrismaClient {
  if (!prismaClient) {
    prismaClient = new PrismaClient();
  }
  return prismaClient;
}

export async function getDatabaseHealth(enabled: boolean) {
  if (!enabled) {
    return {
      enabled: false,
      ok: true,
      message: "DATABASE_URL missing; running in memory/demo mode."
    };
  }

  try {
    const prisma = getPrismaClient();
    await prisma.$queryRaw`SELECT 1`;
    return { enabled: true, ok: true, message: "Database connected." };
  } catch (error) {
    return {
      enabled: true,
      ok: false,
      message: error instanceof Error ? error.message : "Database connection failed"
    };
  }
}
