import { headers } from "next/headers";
import { prisma } from "@/lib/db";

/**
 * Fixed-window counter stored in Postgres (no Redis). One atomic upsert per call:
 * the window resets when it has expired, otherwise the counter is incremented.
 */
export async function rateLimit(
  key: string,
  limit: number,
  windowSeconds: number,
): Promise<{ ok: boolean; remaining: number }> {
  const rows = await prisma.$queryRaw<{ count: number }[]>`
    INSERT INTO rate_limits ("key", window_start, "count", created_at, updated_at)
    VALUES (${key}, timezone('utc', now()), 1, timezone('utc', now()), timezone('utc', now()))
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE
        WHEN rate_limits.window_start < timezone('utc', now()) - make_interval(secs => ${windowSeconds}::double precision)
        THEN 1 ELSE rate_limits."count" + 1 END,
      window_start = CASE
        WHEN rate_limits.window_start < timezone('utc', now()) - make_interval(secs => ${windowSeconds}::double precision)
        THEN timezone('utc', now()) ELSE rate_limits.window_start END,
      updated_at = timezone('utc', now())
    RETURNING "count"`;
  const count = Number(rows[0]?.count ?? 1);
  return { ok: count <= limit, remaining: Math.max(0, limit - count) };
}

export async function getClientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
}
