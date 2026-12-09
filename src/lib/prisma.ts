import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";

const globalForPrisma = globalThis as unknown as {
  prismaPool?: pg.Pool;
  prismaClient?: PrismaClient;
  prismaUrl?: string;
};

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim());
}

/**
 * Lazily returns a singleton PrismaClient backed by PostgreSQL when DATABASE_URL is configured.
 * Returns null without opening a connection pool when DATABASE_URL is unset.
 */
// Serverless-conscious pool configuration tailored for Neon pooled connections & Vercel functions.
// Keeping max=5 per worker prevents connection starvation across concurrent serverless instances.
export const PRISMA_POOL_CONFIG = {
  max: 5,
  connectionTimeoutMillis: 5000,
  idleTimeoutMillis: 10_000,
  allowExitOnIdle: true,
} as const;

export function getPrismaClient(): PrismaClient | null {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    return null;
  }

  if (globalForPrisma.prismaClient && globalForPrisma.prismaUrl === connectionString) {
    return globalForPrisma.prismaClient;
  }

  if (globalForPrisma.prismaPool && globalForPrisma.prismaUrl !== connectionString) {
    void globalForPrisma.prismaPool.end().catch(() => {
      // Ignore pool shutdown errors when connection string changes between requests
    });
  }

  const pool = new pg.Pool({
    connectionString,
    ...PRISMA_POOL_CONFIG,
  });
  pool.on("error", (error: Error) => {
    console.error(`[PrismaPool] Unexpected PostgreSQL pool error: ${error.message}`);
  });

  const adapter = new PrismaPg(pool);
  const client = new PrismaClient({ adapter });

  globalForPrisma.prismaPool = pool;
  globalForPrisma.prismaClient = client;
  globalForPrisma.prismaUrl = connectionString;

  return client;
}

export default getPrismaClient;
