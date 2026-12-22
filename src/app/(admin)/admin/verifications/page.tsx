import { prisma } from "@/lib/db";
import { formatDateTime } from "@/lib/time";
import { requireActive } from "@/lib/authz";
import { ActionForm, Field } from "@/components/form";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState, PageHeader } from "@/components/empty-state";
import { reviewVerificationAction } from "./actions";

export const metadata = { title: "Alumni verification" };

export default async function VerificationsPage() {
  const admin = await requireActive("ADMIN");
  const [pending, recent] = await Promise.all([
    prisma.verificationRequest.findMany({ where: { status: "PENDING" }, include: { user: true }, orderBy: { createdAt: "asc" } }),
    prisma.verificationRequest.findMany({ where: { status: { not: "PENDING" } }, include: { user: true, reviewer: true }, orderBy: { reviewedAt: "desc" }, take: 10 }),
  ]);

  return (
    <>
      <PageHeader title="Alumni verification" description="Check that the details look right, then approve or reject with a reason. The email domain has already been confirmed by one-time code." />
      {pending.length === 0 ? (
        <EmptyState title="Nothing waiting for review" body="New alumni requests will show up here and in your notifications." />
      ) : (
        <ul className="space-y-4">
          {pending.map((r) => (
            <li key={r.id}>
              <Card>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold">{r.user.name ?? r.user.email}</p>
                    <p className="text-sm text-slate-600">{r.user.email}</p>
                  </div>
                  <span className="text-xs text-slate-600">Requested {formatDateTime(r.createdAt, admin.timezone)}</span>
                </div>
                <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                  <div><dt className="text-slate-600">Batch and department</dt><dd>{r.batchYear}, {r.department}</dd></div>
                  <div><dt className="text-slate-600">Current role</dt><dd>{r.jobTitle} at {r.company}</dd></div>
                  {r.linkedinUrl && (
                    <div className="sm:col-span-2"><dt className="text-slate-600">LinkedIn</dt><dd><a className="text-indigo-800 underline" href={r.linkedinUrl} target="_blank" rel="noopener noreferrer">{r.linkedinUrl}</a></dd></div>
                  )}
                </dl>
                <div className="mt-4 grid gap-4 border-t border-slate-200 pt-4 sm:grid-cols-2">
                  <ActionForm action={reviewVerificationAction} hidden={{ requestId: r.id, decision: "approve" }} submitLabel="Approve" pendingLabel="Approving…" />
                  <ActionForm action={reviewVerificationAction} hidden={{ requestId: r.id, decision: "reject" }} submitLabel="Reject" pendingLabel="Rejecting…" buttonVariant="outline">
                    <Field name="note" label="Reason for rejection" required hint="Shown to the alumnus so they can fix it." />
                  </ActionForm>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}

      {recent.length > 0 && (
        <section className="mt-10" aria-labelledby="recent">
          <h2 id="recent" className="mb-3 text-lg font-semibold">Recently reviewed</h2>
          <ul className="divide-y divide-slate-200 rounded-lg border border-slate-300 bg-white">
            {recent.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                <span>{r.user.name ?? r.user.email} <span className="text-slate-600">({r.company})</span></span>
                <span className="flex items-center gap-2">
                  <Badge tone={r.status === "APPROVED" ? "success" : "danger"}>{r.status === "APPROVED" ? "Approved" : "Rejected"}</Badge>
                  <span className="text-xs text-slate-600">by {r.reviewer?.name ?? r.reviewer?.email ?? "admin"}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
