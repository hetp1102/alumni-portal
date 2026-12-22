"use server";

import { revalidatePath } from "next/cache";
import { fail, formToObject, success, zodFail, type ActionState } from "@/lib/action";
import { prisma } from "@/lib/db";
import { requireActive } from "@/lib/authz";
import { buildIcs } from "@/lib/ics";
import { sendEmailSafe } from "@/lib/email";
import { notificationEmail } from "@/lib/emails";
import { formatDateTime } from "@/lib/time";
import { scheduleReminders } from "@/lib/queue";
import { bookSlot } from "@/lib/services/bookings";
import { bookSlotSchema } from "@/lib/validation/booking";

export async function bookSlotAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const student = await requireActive("STUDENT");
  const parsed = bookSlotSchema.safeParse(formToObject(fd));
  if (!parsed.success) return zodFail(parsed.error);

  const result = await bookSlot(student.id, parsed.data.slotId, parsed.data.topic);
  if (!result.ok) {
    const messages = {
      taken: "Someone else just booked this slot. Pick another one.",
      past: "This slot has already started.",
      not_found: "This slot is no longer available.",
    } as const;
    revalidatePath("/alumni", "layout");
    return fail(messages[result.reason]);
  }

  // Everything below is a side effect of a booking that already succeeded, so failures here are logged, not surfaced.
  const alumnus = await prisma.user.findUniqueOrThrow({ where: { id: result.alumniId } });
  const summary = `Mentorship session: ${student.name ?? student.email} and ${alumnus.name ?? alumnus.email}`;
  const description = parsedTopic(parsed.data.topic);
  const ics = buildIcs({ uid: `${result.bookingId}@alumni-portal`, start: result.startsAt, end: result.endsAt, summary, description, organizerEmail: alumnus.email, attendeeEmail: student.email });
  const attachments = [{ filename: "session.ics", content: ics, contentType: "text/calendar; method=REQUEST; charset=utf-8" }];

  for (const [person, other] of [[student, alumnus], [alumnus, student]] as const) {
    const title = "Session booked";
    const body = `${formatDateTime(result.startsAt, person.timezone)} with ${other.name ?? other.email}.${parsed.data.topic ? ` Topic: ${parsed.data.topic}` : ""}`;
    await prisma.notification.create({ data: { userId: person.id, type: "BOOKING_CREATED", title, body, href: "/sessions" } }).catch(console.error);
    await sendEmailSafe({ to: person.email, ...notificationEmail(title, body, "/sessions"), attachments });
  }
  await scheduleReminders({ id: result.bookingId, startsAt: result.startsAt }).catch((err) => console.error("[queue] reminders not scheduled", err));

  revalidatePath("/alumni", "layout");
  revalidatePath("/sessions");
  return success("Booked. A calendar invite is on its way to your inbox.");
}

function parsedTopic(topic?: string) {
  return topic ? `Topic: ${topic}` : "Mock interview / mentorship session booked through Alumni Portal.";
}
