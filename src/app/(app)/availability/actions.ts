"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { fail, formToObject, success, zodFail, type ActionState } from "@/lib/action";
import { prisma } from "@/lib/db";
import { requireActive } from "@/lib/authz";
import { localToUtc } from "@/lib/time";
import { createSlotSchema } from "@/lib/validation/booking";

export async function createSlotAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const alumnus = await requireActive("ALUMNI");
  const parsed = createSlotSchema.safeParse(formToObject(fd));
  if (!parsed.success) return zodFail(parsed.error);

  // The wall-clock time the alumnus typed is interpreted in their own time zone and stored as UTC.
  const startsAt = localToUtc(parsed.data.startsLocal, alumnus.timezone);
  const endsAt = new Date(startsAt.getTime() + parsed.data.durationMin * 60_000);
  if (startsAt.getTime() <= Date.now() + 15 * 60_000) return fail("Pick a start time at least 15 minutes from now.", { startsLocal: ["Must be in the future"] });

  const overlap = await prisma.availabilitySlot.findFirst({
    where: { alumniId: alumnus.id, deletedAt: null, startsAt: { lt: endsAt }, endsAt: { gt: startsAt } },
  });
  if (overlap) return fail("This overlaps with another slot you already added.", { startsLocal: ["Overlaps an existing slot"] });

  try {
    await prisma.availabilitySlot.create({ data: { alumniId: alumnus.id, startsAt, endsAt } });
  } catch (err) {
    // A soft-deleted slot at the same start time still holds the unique key; revive it instead.
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      await prisma.availabilitySlot.updateMany({ where: { alumniId: alumnus.id, startsAt, booking: { is: null } }, data: { deletedAt: null, endsAt } });
    } else throw err;
  }
  revalidatePath("/availability");
  return success("Slot added");
}

export async function deleteSlotAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const alumnus = await requireActive("ALUMNI");
  const slotId = formToObject(fd).slotId;
  if (!slotId) return fail("Missing slot.");
  const result = await prisma.availabilitySlot.updateMany({
    where: { id: slotId, alumniId: alumnus.id, deletedAt: null, booking: { is: null } },
    data: { deletedAt: new Date() },
  });
  if (result.count !== 1) return fail("Booked slots cannot be removed. Cancel the session first.");
  revalidatePath("/availability");
  return success("Slot removed");
}
