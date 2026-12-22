"use server";

import { revalidatePath } from "next/cache";
import { fail, formToObject, success, zodFail, type ActionState } from "@/lib/action";
import { prisma } from "@/lib/db";
import { requireActive } from "@/lib/authz";
import { notify } from "@/lib/services/notifications";
import { resolveReportSchema } from "@/lib/validation/jobs";

export async function removeJobAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireActive("ADMIN");
  const jobId = formToObject(fd).jobId;
  if (!jobId) return fail("Missing job.");
  const job = await prisma.jobPost.findUnique({ where: { id: jobId } });
  if (!job || job.deletedAt) return fail("This job is already removed.");

  await prisma.$transaction(async (tx) => {
    await tx.jobPost.update({ where: { id: jobId }, data: { status: "REMOVED", deletedAt: new Date() } });
    await notify(tx, { userId: job.alumniId, type: "JOB_REMOVED", title: "A job post was removed by an admin", body: job.title, href: "/jobs" });
  });
  revalidatePath("/admin/jobs");
  revalidatePath("/jobs");
  return success("Job removed");
}

export async function resolveReportAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await requireActive("ADMIN");
  const parsed = resolveReportSchema.safeParse(formToObject(fd));
  if (!parsed.success) return zodFail(parsed.error);

  const result = await prisma.report.updateMany({
    where: { id: parsed.data.reportId, status: "OPEN" },
    data: { status: parsed.data.decision === "resolve" ? "RESOLVED" : "DISMISSED", resolvedBy: admin.id, resolutionNote: parsed.data.note ?? null, resolvedAt: new Date() },
  });
  if (result.count !== 1) return fail("This report was already handled.");
  revalidatePath("/admin/reports");
  return success("Report updated");
}
