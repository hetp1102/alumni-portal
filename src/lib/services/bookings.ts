import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";

export type BookResult =
  | { ok: true; bookingId: string; alumniId: string; startsAt: Date; endsAt: Date }
  | { ok: false; reason: "not_found" | "taken" | "past" };

/**
 * Double-booking protection, two layers:
 * 1. SELECT ... FOR UPDATE on the slot row serialises concurrent attempts for the same slot.
 * 2. bookings.slot_id is UNIQUE, so even if the lock were bypassed the database rejects the second row.
 */
export async function bookSlot(studentId: string, slotId: string, topic?: string): Promise<BookResult> {
  try {
    return await prisma.$transaction(
      async (tx): Promise<BookResult> => {
        const locked = await tx.$queryRaw<{ id: string }[]>`
          SELECT id FROM availability_slots WHERE id = ${slotId} AND deleted_at IS NULL FOR UPDATE`;
        if (locked.length === 0) return { ok: false, reason: "not_found" };

        const slot = await tx.availabilitySlot.findUniqueOrThrow({ where: { id: slotId }, include: { booking: true } });
        if (slot.startsAt.getTime() <= Date.now()) return { ok: false, reason: "past" };
        if (slot.booking) return { ok: false, reason: "taken" };

        const booking = await tx.booking.create({ data: { slotId, studentId, topic } });
        return { ok: true, bookingId: booking.id, alumniId: slot.alumniId, startsAt: slot.startsAt, endsAt: slot.endsAt };
      },
      { maxWait: 30_000, timeout: 30_000 },
    );
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") return { ok: false, reason: "taken" };
    throw err;
  }
}

export type CancelResult =
  | { ok: true; studentId: string; alumniId: string; startsAt: Date }
  | { ok: false; reason: "not_found" | "forbidden" | "started" };

/** Cancelling frees the slot again (the booking row is removed; notifications keep the history). */
export async function cancelBooking(bookingId: string, actorId: string): Promise<CancelResult> {
  return prisma.$transaction(async (tx): Promise<CancelResult> => {
    const booking = await tx.booking.findUnique({ where: { id: bookingId }, include: { slot: true } });
    if (!booking) return { ok: false, reason: "not_found" };
    if (actorId !== booking.studentId && actorId !== booking.slot.alumniId) return { ok: false, reason: "forbidden" };
    if (booking.slot.startsAt.getTime() <= Date.now()) return { ok: false, reason: "started" };
    await tx.booking.delete({ where: { id: bookingId } });
    return { ok: true, studentId: booking.studentId, alumniId: booking.slot.alumniId, startsAt: booking.slot.startsAt };
  });
}
