import PgBoss from "pg-boss";

export const REMINDER_QUEUE = "session-reminder";
export type ReminderPayload = { bookingId: string; kind: "24h" | "15m" };

const OFFSETS: { kind: ReminderPayload["kind"]; ms: number }[] = [
  { kind: "24h", ms: 24 * 60 * 60 * 1000 },
  { kind: "15m", ms: 15 * 60 * 1000 },
];

let bossPromise: Promise<PgBoss> | undefined;

/** One started pg-boss instance per process. Use DIRECT_URL (non-pooled) with Neon. */
export function getBoss(): Promise<PgBoss> {
  bossPromise ??= (async () => {
    const connectionString = process.env.DIRECT_URL || process.env.DATABASE_URL;
    const boss = new PgBoss({ connectionString, max: 2 });
    boss.on("error", (err) => console.error("[pg-boss]", err));
    await boss.start();
    await boss.createQueue(REMINDER_QUEUE);
    return boss;
  })();
  bossPromise.catch(() => {
    bossPromise = undefined;
  });
  return bossPromise;
}

/** Enqueues the 24h and 15min reminders. Reminders already in the past are skipped. */
export async function scheduleReminders(booking: { id: string; startsAt: Date }): Promise<void> {
  const boss = await getBoss();
  for (const { kind, ms } of OFFSETS) {
    const runAt = booking.startsAt.getTime() - ms;
    if (runAt <= Date.now()) continue;
    const payload: ReminderPayload = { bookingId: booking.id, kind };
    await boss.send(REMINDER_QUEUE, payload, {
      startAfter: new Date(runAt),
      singletonKey: `${booking.id}:${kind}`,
      retryLimit: 3,
      retryDelay: 60,
    });
  }
}
