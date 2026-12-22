import { PrismaClient } from "@prisma/client";

export const hasDb = Boolean(process.env.TEST_DATABASE_URL);

/** Integration tests run against TEST_DATABASE_URL (never the dev database). */
export function useTestDatabase() {
  if (process.env.TEST_DATABASE_URL) process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
  return new PrismaClient({ datasourceUrl: process.env.TEST_DATABASE_URL });
}
