"use server";

import { redirect } from "next/navigation";
import { fail, formToObject, zodFail, type ActionState } from "@/lib/action";
import { prisma } from "@/lib/db";
import { requireSignedIn } from "@/lib/authz";
import { alumniDetailsSchema } from "@/lib/validation/auth";
import { notifyAdmins } from "@/lib/services/notifications";

/** A rejected alumnus can fix their details and apply again. Every attempt stays as its own row. */
export async function reapplyAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireSignedIn();
  if (user.role !== "ALUMNI" || user.status !== "PENDING_VERIFICATION") redirect("/dashboard");

  const parsed = alumniDetailsSchema.safeParse(formToObject(fd));
  if (!parsed.success) return zodFail(parsed.error);

  const latest = await prisma.verificationRequest.findFirst({ where: { userId: user.id }, orderBy: { createdAt: "desc" } });
  if (!latest || latest.status !== "REJECTED") return fail("Your request is still being reviewed.");

  const details = { ...parsed.data, linkedinUrl: parsed.data.linkedinUrl ?? null };
  await prisma.$transaction(async (tx) => {
    await tx.verificationRequest.create({ data: { userId: user.id, ...details } });
    await tx.profile.upsert({ where: { userId: user.id }, create: { userId: user.id, ...details }, update: details });
    await notifyAdmins(tx, { type: "VERIFICATION_REQUESTED", title: "Alumni verification re-submitted", body: `${user.name ?? user.email} updated their details`, href: "/admin/verifications" });
  });
  redirect("/pending");
}
