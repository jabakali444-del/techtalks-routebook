import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis;

export const prisma =
  globalForPrisma.routeBookPrisma ??
  new PrismaClient({
    datasourceUrl:
      process.env.DATABASE_URL ??
      process.env.STORAGE_DATABASE_URL_POOLED ??
      process.env.STORAGE_DATABASE_URL,
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.routeBookPrisma = prisma;
}
