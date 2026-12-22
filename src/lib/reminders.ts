import { prisma } from "@/lib/db";
import { sendEmailSafe } from "@/lib/email";
import { notificationEmail } from "@/lib/emails";
import { formatDateTime } from "@/lib/time";
import type { ReminderPayload } from "@/lib/queue";

/** Shared by the long-running worker and the /api/jobs/run endpoint. Safe to run twice. */
export async function processReminder({ bookingId, kind }: ReminderPayload): Promise<void> {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { slot: { include: { alumni: true } }, student: true },
  });
  // Booking cancelled in the meantime, or the session has already started: nothing to send.
  if (!booking || booking.slot.startsAt.getTime() <= Date.now()) return;

  const when = kind === "24h" ? "tomorrow" : "in 15 minutes";
  const pairs = [
    { person: booking.student, other: booking.slot.alumni, href: "/sessions" },
    { person: booking.slot.alumni, other: booking.student, href: "/sessions" },
  ];
  for (const { person, other, href } of pairs) {
    const title = `Session reminder: ${when}`;
    const body = `Your mentorship session with ${other.name ?? other.email} starts ${formatDateTime(booking.slot.startsAt, person.timezone)}.`;
    await prisma.notification.create({ data: { userId: person.id, type: "SESSION_REMINDER", title, body, href } });
    await sendEmailSafe({ to: person.email, ...notificationEmail(title, body, href) });
  }
}
