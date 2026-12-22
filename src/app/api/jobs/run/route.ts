import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { getBoss, REMINDER_QUEUE, type ReminderPayload } from "@/lib/queue";
import { processReminder } from "@/lib/reminders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function authorised(req: Request): boolean {
  const secret = env().CRON_SECRET;
  if (!secret) return false;
  const given = req.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Serverless job runner. Vercel Cron (or any pinger, every minute) calls this with
 * "Authorization: Bearer $CRON_SECRET". It drains due reminder jobs, then tidies old rows.
 */
async function run(req: Request) {
  if (!env().CRON_SECRET) return NextResponse.json({ error: "CRON_SECRET is not configured" }, { status: 503 });
  if (!authorised(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const boss = await getBoss();
  let processed = 0;
  let failed = 0;
  for (let i = 0; i < 10; i++) {
    const jobs = await boss.fetch<ReminderPayload>(REMINDER_QUEUE, { batchSize: 25 });
    if (!jobs || jobs.length === 0) break;
    for (const job of jobs) {
      try {
        await processReminder(job.data);
        await boss.complete(REMINDER_QUEUE, job.id);
        processed++;
      } catch (err) {
        failed++;
        await boss.fail(REMINDER_QUEUE, job.id, { message: err instanceof Error ? err.message : "unknown" });
      }
    }
  }

  const dayAgo = new Date(Date.now() - 86_400_000);
  await Promise.all([
    prisma.rateLimit.deleteMany({ where: { windowStart: { lt: dayAgo } } }),
    prisma.otpCode.deleteMany({ where: { expiresAt: { lt: dayAgo } } }),
  ]);
  return NextResponse.json({ processed, failed });
}

export const GET = run;
export const POST = run;
