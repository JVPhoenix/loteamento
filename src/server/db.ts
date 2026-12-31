import { PrismaClient } from "@prisma/client";

// Em desenvolvimento, os arquivos são recarregados a cada mudança. Assim a conexão é reaproveitada.
const globalDb = globalThis as typeof globalThis & { db?: PrismaClient };

export const db = globalDb.db ?? new PrismaClient();
if (process.env.NODE_ENV !== "production") globalDb.db = db;
