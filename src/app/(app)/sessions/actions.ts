"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { fail, formToObject, success, zodFail, type ActionState } from "@/lib/action";
import { prisma } from "@/lib/db";
import { requireActive } from "@/lib/authz";
import { formatDateTime } from "@/lib/time";
import { cancelBooking } from "@/lib/services/bookings";
import { notify } from "@/lib/services/notifications";
import { cancelBookingSchema, feedbackSchema } from "@/lib/validation/booking";

export async function cancelBookingAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireActive("STUDENT", "ALUMNI");
  const parsed = cancelBookingSchema.safeParse(formToObject(fd));
  if (!parsed.success) return zodFail(parsed.error);

  const result = await cancelBooking(parsed.data.bookingId, user.id);
  if (!result.ok) {
    const messages = { not_found: "This session no longer exists.", forbidden: "You cannot cancel this session.", started: "This session has already started." } as const;
    return fail(messages[result.reason]);
  }
  const otherId = user.id === result.studentId ? result.alumniId : result.studentId;
  const other = await prisma.user.findUnique({ where: { id: otherId } });
  await notify(prisma, {
    userId: otherId,
    type: "BOOKING_CANCELLED",
    title: "Session cancelled",
    body: `${user.name ?? user.email} cancelled the session on ${formatDateTime(result.startsAt, other?.timezone ?? "UTC")}.`,
    href: "/sessions",
  });
  revalidatePath("/sessions");
  return success("Session cancelled");
}

export async function submitFeedbackAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const student = await requireActive("STUDENT");
  const parsed = feedbackSchema.safeParse(formToObject(fd));
  if (!parsed.success) return zodFail(parsed.error);
  const { bookingId, wouldRecommend, ...scores } = parsed.data;

  const booking = await prisma.booking.findFirst({ where: { id: bookingId, studentId: student.id }, include: { slot: true } });
  if (!booking) return fail("Session not found.");
  if (booking.slot.endsAt.getTime() > Date.now()) return fail("You can leave feedback once the session has ended.");

  try {
    await prisma.sessionFeedback.create({ data: { bookingId, studentId: student.id, wouldRecommend: wouldRecommend === "yes", ...scores } });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") return fail("You already left feedback for this session.");
    throw err;
  }
  await notify(prisma, { userId: booking.slot.alumniId, type: "FEEDBACK_RECEIVED", title: "New session feedback", body: `You received ${scores.rating} out of 5.`, href: "/sessions" });
  revalidatePath("/sessions");
  return success("Thanks for the feedback");
}
