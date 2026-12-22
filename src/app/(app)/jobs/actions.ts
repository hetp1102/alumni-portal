"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { fail, formToObject, success, zodFail, type ActionState } from "@/lib/action";
import { prisma } from "@/lib/db";
import { requireActive } from "@/lib/authz";
import { MAX_ACTIVE_REFERRALS } from "@/lib/constants";
import { applyForReferral } from "@/lib/services/referrals";
import { notifyAdmins } from "@/lib/services/notifications";
import { applySchema, createJobSchema, reportSchema } from "@/lib/validation/jobs";

export async function createJobAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const alumnus = await requireActive("ALUMNI");
  const parsed = createJobSchema.safeParse(formToObject(fd));
  if (!parsed.success) return zodFail(parsed.error);

  const recent = await prisma.jobPost.count({ where: { alumniId: alumnus.id, createdAt: { gt: new Date(Date.now() - 86_400_000) } } });
  if (recent >= 10) return fail("You have posted 10 jobs in the last day. Try again tomorrow.");

  const job = await prisma.jobPost.create({ data: { alumniId: alumnus.id, ...parsed.data } });
  revalidatePath("/jobs");
  redirect(`/jobs/${job.id}`);
}

export async function applyAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const student = await requireActive("STUDENT");
  const parsed = applySchema.safeParse(formToObject(fd));
  if (!parsed.success) return zodFail(parsed.error);

  const result = await applyForReferral({ studentId: student.id, jobPostId: parsed.data.jobPostId, note: parsed.data.note });
  if (!result.ok) {
    const messages = {
      no_resume: "Upload your resume on your profile before applying.",
      storage: "We could not save a copy of your resume. Try again in a moment.",
      job_unavailable: "This job is no longer open.",
      limit: `You already have ${MAX_ACTIVE_REFERRALS} active referral requests. Wait for one to finish or withdraw it first.`,
      duplicate: "You have already applied for this job.",
    } as const;
    return fail(messages[result.reason]);
  }
  revalidatePath("/referrals");
  redirect("/referrals");
}

export async function reportAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireActive("STUDENT", "ALUMNI");
  const parsed = reportSchema.safeParse(formToObject(fd));
  if (!parsed.success) return zodFail(parsed.error);
  const { targetType, targetId, reason } = parsed.data;

  const exists = targetType === "JOB_POST" ? await prisma.jobPost.findUnique({ where: { id: targetId }, select: { id: true } }) : await prisma.user.findUnique({ where: { id: targetId }, select: { id: true } });
  if (!exists) return fail("That item no longer exists.");
  if (targetType === "USER" && targetId === user.id) return fail("You cannot report yourself.");

  const open = await prisma.report.count({ where: { reporterId: user.id, targetType, targetId, status: "OPEN" } });
  if (open > 0) return fail("You already reported this. An admin will review it.");

  await prisma.$transaction(async (tx) => {
    await tx.report.create({ data: { reporterId: user.id, targetType, targetId, reason } });
    await notifyAdmins(tx, { type: "REPORT_FILED", title: "New report to review", body: reason.slice(0, 120), href: "/admin/reports" });
  });
  return success("Thanks. An admin will review your report.");
}
