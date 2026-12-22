"use server";

import { revalidatePath } from "next/cache";
import { fail, formToObject, success, zodFail, type ActionState } from "@/lib/action";
import { prisma } from "@/lib/db";
import { requireActive } from "@/lib/authz";
import { sendEmailSafe } from "@/lib/email";
import { notificationEmail } from "@/lib/emails";
import { notify } from "@/lib/services/notifications";
import { reviewVerificationSchema } from "@/lib/validation/jobs";

export async function reviewVerificationAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await requireActive("ADMIN");
  const parsed = reviewVerificationSchema.safeParse(formToObject(fd));
  if (!parsed.success) return zodFail(parsed.error);
  const { requestId, decision, note } = parsed.data;
  const approve = decision === "approve";

  const outcome = await prisma.$transaction(async (tx) => {
    // Conditional update: two admins clicking at once cannot both review the same request.
    const claimed = await tx.verificationRequest.updateMany({
      where: { id: requestId, status: "PENDING" },
      data: { status: approve ? "APPROVED" : "REJECTED", reviewedBy: admin.id, reviewNote: note ?? null, reviewedAt: new Date() },
    });
    if (claimed.count !== 1) return null;
    const request = await tx.verificationRequest.findUniqueOrThrow({ where: { id: requestId }, include: { user: true } });
    if (approve) await tx.user.update({ where: { id: request.userId }, data: { status: "ACTIVE" } });
    await notify(tx, {
      userId: request.userId,
      type: "VERIFICATION_REVIEWED",
      title: approve ? "You are verified" : "Verification needs changes",
      body: approve ? "Students can now find you and book sessions." : note,
      href: approve ? "/dashboard" : "/pending",
    });
    return request.user;
  });

  if (!outcome) return fail("This request was already reviewed.");
  const title = approve ? "Your alumni account is approved" : "Your alumni verification needs changes";
  await sendEmailSafe({ to: outcome.email, ...notificationEmail(title, approve ? "You can now set your availability and post jobs." : (note ?? ""), approve ? "/dashboard" : "/pending") });
  revalidatePath("/admin/verifications");
  return success(approve ? "Approved" : "Rejected");
}
