import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireActive } from "@/lib/authz";
import { formatDateTime } from "@/lib/time";
import { ActionForm, Field } from "@/components/form";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/empty-state";
import { resolveReportAction } from "../actions";

export const metadata = { title: "Reports" };

export default async function ReportsPage() {
  const admin = await requireActive("ADMIN");
  const reports = await prisma.report.findMany({ where: { status: "OPEN" }, include: { reporter: true }, orderBy: { createdAt: "asc" }, take: 100 });
  const jobIds = reports.filter((r) => r.targetType === "JOB_POST").map((r) => r.targetId);
  const userIds = reports.filter((r) => r.targetType === "USER").map((r) => r.targetId);
  const [jobs, users] = await Promise.all([
    prisma.jobPost.findMany({ where: { id: { in: jobIds } }, select: { id: true, title: true, company: true } }),
    prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, name: true, email: true } }),
  ]);
  const jobMap = new Map(jobs.map((j) => [j.id, j]));
  const userMap = new Map(users.map((u) => [u.id, u]));

  return (
    <>
      <PageHeader title="Reports" description="Open reports from students and alumni. Resolve once you have acted, or dismiss if nothing is wrong." />
      {reports.length === 0 ? (
        <EmptyState title="No open reports" />
      ) : (
        <ul className="space-y-4">
          {reports.map((r) => {
            const job = jobMap.get(r.targetId);
            const target = r.targetType === "JOB_POST" ? job : userMap.get(r.targetId);
            return (
              <li key={r.id}>
                <Card>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge tone="warning">{r.targetType === "JOB_POST" ? "Job post" : "User"}</Badge>
                    <span className="text-xs text-slate-600">{formatDateTime(r.createdAt, admin.timezone)} · from {r.reporter.name ?? r.reporter.email}</span>
                  </div>
                  <p className="mt-2 font-medium">
                    {r.targetType === "JOB_POST" ? (job ? <Link className="text-indigo-800 hover:underline" href={`/jobs/${job.id}`}>{job.title} at {job.company}</Link> : "Job no longer exists") : target && "email" in target ? (target.name ?? target.email) : "User no longer exists"}
                  </p>
                  <p className="mt-1 text-sm text-slate-800">{r.reason}</p>
                  <div className="mt-4 grid gap-4 border-t border-slate-200 pt-4 sm:grid-cols-2">
                    <ActionForm action={resolveReportAction} hidden={{ reportId: r.id, decision: "resolve" }} submitLabel="Mark resolved" buttonSize="sm">
                      <Field name="note" label="Resolution note (optional)" />
                    </ActionForm>
                    <ActionForm action={resolveReportAction} hidden={{ reportId: r.id, decision: "dismiss" }} submitLabel="Dismiss" buttonVariant="outline" buttonSize="sm" />
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
