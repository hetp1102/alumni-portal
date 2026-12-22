import Link from "next/link";
import { notFound } from "next/navigation";
import { requireActive } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { MAX_ACTIVE_REFERRALS } from "@/lib/constants";
import { ACTIVE_STATUSES, STATUS_LABEL } from "@/lib/referral-machine";
import { ActionForm, Field } from "@/components/form";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { applyAction, reportAction } from "../actions";

export const metadata = { title: "Job" };

export default async function JobPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireActive("STUDENT", "ALUMNI");
  const { id } = await params;
  const job = await prisma.jobPost.findFirst({ where: { id, status: "ACTIVE", deletedAt: null }, include: { alumni: { include: { profile: true } } } });
  if (!job) notFound();

  const isStudent = user.role === "STUDENT";
  const [profile, existing, activeCount] = isStudent
    ? await Promise.all([
        prisma.profile.findUnique({ where: { userId: user.id } }),
        prisma.referralApplication.findUnique({ where: { studentId_jobPostId: { studentId: user.id, jobPostId: job.id } } }),
        prisma.referralApplication.count({ where: { studentId: user.id, status: { in: ACTIVE_STATUSES } } }),
      ])
    : [null, null, 0];

  return (
    <>
      <p className="mb-4 text-sm"><Link href="/jobs" className="text-indigo-800 underline">Back to jobs</Link></p>
      <Card>
        <h1 className="text-2xl font-semibold">{job.title}</h1>
        <p className="text-slate-700">{job.company} · {job.location}</p>
        <p className="mt-1 text-sm text-slate-600">Posted by {job.alumni.name ?? "an alumnus"}{job.alumni.profile?.jobTitle ? `, ${job.alumni.profile.jobTitle}` : ""}</p>
        <p className="mt-4 whitespace-pre-line text-sm text-slate-900">{job.description}</p>
      </Card>

      {isStudent && (
        <Card className="mt-6">
          <h2 className="mb-2 font-semibold">Ask for a referral</h2>
          {existing ? (
            <p className="text-sm">You applied for this job. Status: <Badge tone="info">{STATUS_LABEL[existing.status]}</Badge> <Link href="/referrals" className="ml-2 text-indigo-800 underline">Track it</Link></p>
          ) : !profile?.resumeKey ? (
            <p className="text-sm text-amber-900">Upload your resume first. <Link href="/profile" className="underline">Go to profile</Link></p>
          ) : activeCount >= MAX_ACTIVE_REFERRALS ? (
            <p className="text-sm text-amber-900">You have {MAX_ACTIVE_REFERRALS} active requests, which is the maximum. Withdraw one or wait for a decision.</p>
          ) : (
            <ActionForm action={applyAction} hidden={{ jobPostId: job.id }} submitLabel="Request referral" pendingLabel="Sending…">
              <p className="text-sm text-slate-700">A copy of your current resume ({profile.resumeName}) is attached to the request. You have used {activeCount} of {MAX_ACTIVE_REFERRALS} active requests.</p>
              <Field name="note" label="Note to the alumnus (optional)" as="textarea" rows={3} maxLength={500} />
            </ActionForm>
          )}
        </Card>
      )}

      {job.alumniId !== user.id && (
        <details className="mt-8 text-sm">
          <summary className="cursor-pointer text-slate-700">Report this job post</summary>
          <ActionForm action={reportAction} hidden={{ targetType: "JOB_POST", targetId: job.id }} submitLabel="Send report" buttonVariant="outline" className="mt-3 max-w-md">
            <Field name="reason" label="What is wrong with this post?" as="textarea" rows={3} required />
          </ActionForm>
        </details>
      )}
    </>
  );
}
