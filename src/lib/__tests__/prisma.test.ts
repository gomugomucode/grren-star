/**
 * @jest-environment node
 */
const mockPoolOn = jest.fn();
const mockPoolEnd = jest.fn().mockResolvedValue(undefined);
const mockPoolCtor = jest.fn().mockImplementation(() => ({
  on: (...args: unknown[]) => mockPoolOn(...args),
  end: (...args: unknown[]) => mockPoolEnd(...args),
}));

jest.mock("pg", () => ({
  __esModule: true,
  default: {
    Pool: function (...args: unknown[]) {
      return mockPoolCtor(...args);
    },
  },
}));

jest.mock("@prisma/adapter-pg", () => ({
  __esModule: true,
  PrismaPg: function (pool: unknown) {
    return { pool };
  },
}));

jest.mock("@prisma/client", () => ({
  __esModule: true,
  PrismaClient: function (opts: unknown) {
    return { opts };
  },
}));

import { getPrismaClient, isDatabaseConfigured, PRISMA_POOL_CONFIG } from "@/lib/prisma";

describe("PostgreSQL Prisma pool configuration", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    mockPoolCtor.mockClear();
    mockPoolOn.mockClear();
    mockPoolEnd.mockClear();
    process.env = { ...originalEnv };
    delete process.env.DATABASE_URL;
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it("returns null cleanly when DATABASE_URL is absent", () => {
    expect(isDatabaseConfigured()).toBe(false);
    expect(getPrismaClient()).toBeNull();
    expect(mockPoolCtor).not.toHaveBeenCalled();
  });

  it("configures explicit serverless pool limits and error listener", () => {
    process.env.DATABASE_URL = "postgresql://user:pass@ep-demo-pooler.us-east-1.aws.neon.tech/neondb";

    const client = getPrismaClient();
    expect(client).toBeTruthy();

    expect(mockPoolCtor).toHaveBeenCalledWith(
      expect.objectContaining({
        connectionString: process.env.DATABASE_URL,
        max: PRISMA_POOL_CONFIG.max,
        connectionTimeoutMillis: PRISMA_POOL_CONFIG.connectionTimeoutMillis,
        idleTimeoutMillis: PRISMA_POOL_CONFIG.idleTimeoutMillis,
        allowExitOnIdle: PRISMA_POOL_CONFIG.allowExitOnIdle,
      })
    );
    expect(PRISMA_POOL_CONFIG.max).toBeLessThanOrEqual(10);
    expect(mockPoolOn).toHaveBeenCalledWith("error", expect.any(Function));
  });
});
