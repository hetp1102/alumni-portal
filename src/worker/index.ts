/**
 * Long-running reminder worker: `npm run worker`.
 * Run it on any always-on host (Railway, Fly.io, Render, a VPS). On Vercel use /api/jobs/run instead.
 */
import { getBoss, REMINDER_QUEUE, type ReminderPayload } from "@/lib/queue";
import { processReminder } from "@/lib/reminders";

async function main() {
  const boss = await getBoss();
  await boss.work<ReminderPayload>(REMINDER_QUEUE, async (jobs) => {
    for (const job of jobs) await processReminder(job.data);
  });
  console.info(`[worker] listening on queue "${REMINDER_QUEUE}"`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
