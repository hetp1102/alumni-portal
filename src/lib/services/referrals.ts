import { randomUUID } from "node:crypto";
import { Prisma, type ReferralStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { MAX_ACTIVE_REFERRALS } from "@/lib/constants";
import { ACTIVE_STATUSES, canTransition, STATUS_LABEL } from "@/lib/referral-machine";
import { copyObject, deleteObject } from "@/lib/storage";
import { notify } from "@/lib/services/notifications";

export class ReferralError extends Error {
  constructor(
    public code: "not_found" | "forbidden" | "invalid_transition",
    message: string,
  ) {
    super(message);
  }
}

export type ApplyResult =
  | { ok: true; id: string; alumniId: string; jobTitle: string }
  | { ok: false; reason: "no_resume" | "storage" | "job_unavailable" | "limit" | "duplicate" };

export async function applyForReferral(input: { studentId: string; jobPostId: string; note?: string }): Promise<ApplyResult> {
  const profile = await prisma.profile.findUnique({ where: { userId: input.studentId } });
  if (!profile?.resumeKey) return { ok: false, reason: "no_resume" };

  // Snapshot the resume now: later uploads must not change what the alumnus reviews.
  const id = randomUUID();
  const snapshotKey = `snapshots/${id}.pdf`;
  try {
    await copyObject(profile.resumeKey, snapshotKey);
  } catch (err) {
    console.error("[referral] snapshot failed", err);
    return { ok: false, reason: "storage" };
  }

  try {
    const result = await prisma.$transaction(
      async (tx): Promise<ApplyResult> => {
        // Serialises this student's applications so the "max 3 active" check cannot be raced.
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${input.studentId}))`;

        const job = await tx.jobPost.findFirst({
          where: { id: input.jobPostId, status: "ACTIVE", deletedAt: null, alumni: { status: "ACTIVE", deletedAt: null } },
        });
        if (!job) return { ok: false, reason: "job_unavailable" };

        const duplicate = await tx.referralApplication.findUnique({
          where: { studentId_jobPostId: { studentId: input.studentId, jobPostId: job.id } },
        });
        if (duplicate) return { ok: false, reason: "duplicate" };

        const active = await tx.referralApplication.count({
          where: { studentId: input.studentId, status: { in: ACTIVE_STATUSES } },
        });
        if (active >= MAX_ACTIVE_REFERRALS) return { ok: false, reason: "limit" };

        await tx.referralApplication.create({
          data: {
            id,
            studentId: input.studentId,
            jobPostId: job.id,
            status: "APPLIED",
            note: input.note,
            resumeSnapshotKey: snapshotKey,
            resumeSnapshotName: profile.resumeName ?? "resume.pdf",
          },
        });
        await tx.referralEvent.create({
          data: { applicationId: id, actorId: input.studentId, fromStatus: null, toStatus: "APPLIED", note: input.note },
        });
        await notify(tx, {
          userId: job.alumniId,
          type: "REFERRAL_APPLIED",
          title: "New referral request",
          body: `A student applied for "${job.title}" at ${job.company}.`,
          href: "/referrals",
        });
        return { ok: true, id, alumniId: job.alumniId, jobTitle: job.title };
      },
      { maxWait: 15_000, timeout: 15_000 },
    );
    if (!result.ok) await deleteObject(snapshotKey).catch(() => undefined);
    return result;
  } catch (err) {
    await deleteObject(snapshotKey).catch(() => undefined);
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") return { ok: false, reason: "duplicate" };
    throw err;
  }
}

/**
 * The only way a referral changes state. Locks the row, checks who is acting, rejects invalid
 * transitions and writes the audit event in the same transaction.
 */
export async function transitionReferral(input: {
  applicationId: string;
  actorId: string;
  to: ReferralStatus;
  note?: string;
}): Promise<{ from: ReferralStatus; to: ReferralStatus }> {
  return prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM referral_applications WHERE id = ${input.applicationId} FOR UPDATE`;
    if (locked.length === 0) throw new ReferralError("not_found", "Application not found");

    const app = await tx.referralApplication.findUniqueOrThrow({
      where: { id: input.applicationId },
      include: { jobPost: true },
    });
    const actor = await tx.user.findUniqueOrThrow({ where: { id: input.actorId } });

    const isOwnerAlumnus = actor.role === "ALUMNI" && actor.status === "ACTIVE" && app.jobPost.alumniId === actor.id;
    const isApplicant = actor.id === app.studentId;
    const allowed = input.to === "WITHDRAWN" ? isApplicant : isOwnerAlumnus;
    if (!allowed) throw new ReferralError("forbidden", "You cannot make this change");

    if (!canTransition(app.status, input.to)) {
      throw new ReferralError("invalid_transition", `Cannot move from ${STATUS_LABEL[app.status]} to ${STATUS_LABEL[input.to]}`);
    }

    await tx.referralApplication.update({ where: { id: app.id }, data: { status: input.to } });
    await tx.referralEvent.create({
      data: { applicationId: app.id, actorId: actor.id, fromStatus: app.status, toStatus: input.to, note: input.note },
    });

    const notifyUserId = input.to === "WITHDRAWN" ? app.jobPost.alumniId : app.studentId;
    await notify(tx, {
      userId: notifyUserId,
      type: "REFERRAL_UPDATED",
      title: input.to === "WITHDRAWN" ? "Referral request withdrawn" : `Referral update: ${STATUS_LABEL[input.to]}`,
      body: `"${app.jobPost.title}" at ${app.jobPost.company}${input.note ? `. Note: ${input.note}` : ""}`,
      href: "/referrals",
    });
    return { from: app.status, to: input.to };
  });
}
