import Link from "next/link";
import { requireActive } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { MAX_ACTIVE_REFERRALS } from "@/lib/constants";
import { ACTIVE_STATUSES, STATUS_LABEL, alumniMoves, isFinal } from "@/lib/referral-machine";
import { formatDateTime } from "@/lib/time";
import { ActionForm, Field } from "@/components/form";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/empty-state";
import { transitionAction } from "./actions";
import type { ReferralStatus } from "@prisma/client";

export const metadata = { title: "Referrals" };

const tone = (s: ReferralStatus) => (s === "HIRED" ? "success" : s === "REJECTED" ? "danger" : s === "WITHDRAWN" ? "neutral" : "info");

export default async function ReferralsPage() {
  const user = await requireActive("STUDENT", "ALUMNI");
  const isStudent = user.role === "STUDENT";

  const apps = await prisma.referralApplication.findMany({
    where: isStudent ? { studentId: user.id } : { jobPost: { alumniId: user.id } },
    include: { jobPost: true, student: { include: { profile: true } }, events: { include: { actor: true }, orderBy: { createdAt: "asc" } } },
    orderBy: { updatedAt: "desc" },
    take: 100,
  });
  const activeCount = apps.filter((a) => ACTIVE_STATUSES.includes(a.status)).length;

  return (
    <>
      <PageHeader title={isStudent ? "My referral requests" : "Referral requests"} description={isStudent ? `${activeCount} of ${MAX_ACTIVE_REFERRALS} active requests used.` : "Move each request forward as you review, refer and follow up."} />
      {apps.length === 0 ? (
        <EmptyState title="No referral requests yet" body={isStudent ? "Find a role posted by an alumnus and ask for a referral." : "Requests appear here when students apply to your job posts."} action={isStudent ? { href: "/jobs", label: "Browse jobs" } : { href: "/jobs/new", label: "Post a job" }} />
      ) : (
        <ul className="space-y-4">
          {apps.map((a) => (
            <li key={a.id}>
              <Card>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <Link href={`/jobs/${a.jobPostId}`} className="font-semibold text-indigo-800 hover:underline">{a.jobPost.title}</Link>
                    <p className="text-sm text-slate-700">{a.jobPost.company}{!isStudent && ` · ${a.student.name ?? a.student.email}`}</p>
                  </div>
                  <Badge tone={tone(a.status)}>{STATUS_LABEL[a.status]}</Badge>
                </div>
                {!isStudent && (
                  <div className="mt-2 text-sm">
                    {a.student.profile?.skills.length ? <p className="text-slate-700">Skills: {a.student.profile.skills.join(", ")}</p> : null}
                    {a.note && <p className="mt-1 text-slate-800">Note: {a.note}</p>}
                  </div>
                )}
                <p className="mt-2 text-sm"><a className="text-indigo-800 underline" href={`/api/resume?application=${a.id}`} target="_blank" rel="noopener noreferrer">View resume submitted with this request</a></p>

                {!isFinal(a.status) && (
                  <div className="mt-4 flex flex-wrap items-start gap-3 border-t border-slate-200 pt-4">
                    {isStudent ? (
                      <ActionForm action={transitionAction} hidden={{ applicationId: a.id, to: "WITHDRAWN" }} submitLabel="Withdraw request" buttonVariant="outline" buttonSize="sm" />
                    ) : (
                      alumniMoves(a.status).map((to) => (
                        <ActionForm key={to} action={transitionAction} hidden={{ applicationId: a.id, to }} submitLabel={`Mark ${STATUS_LABEL[to].toLowerCase()}`} buttonVariant={to === "REJECTED" ? "outline" : "default"} buttonSize="sm" className="space-y-2">
                          <Field name="note" label="Note (optional)" maxLength={500} className="min-w-48" />
                        </ActionForm>
                      ))
                    )}
                  </div>
                )}

                <details className="mt-3 text-sm">
                  <summary className="cursor-pointer text-slate-700">History ({a.events.length})</summary>
                  <ol className="mt-2 space-y-1 border-l-2 border-slate-300 pl-3">
                    {a.events.map((e) => (
                      <li key={e.id}>
                        <span className="font-medium">{STATUS_LABEL[e.toStatus]}</span> · {formatDateTime(e.createdAt, user.timezone)} · {e.actor.name ?? e.actor.email}
                        {e.note ? <span className="text-slate-600"> — {e.note}</span> : null}
                      </li>
                    ))}
                  </ol>
                </details>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
