import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireActive } from "@/lib/authz";
import { formatDate } from "@/lib/time";
import { ActionForm } from "@/components/form";
import { Card } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/empty-state";
import { removeJobAction } from "../actions";

export const metadata = { title: "Moderate jobs" };

export default async function AdminJobsPage() {
  const admin = await requireActive("ADMIN");
  const [jobs, reported] = await Promise.all([
    prisma.jobPost.findMany({ where: { status: "ACTIVE", deletedAt: null }, include: { alumni: true, _count: { select: { applications: true } } }, orderBy: { createdAt: "desc" }, take: 100 }),
    prisma.report.groupBy({ by: ["targetId"], where: { targetType: "JOB_POST", status: "OPEN" }, _count: { _all: true } }),
  ]);
  const reportCount = new Map(reported.map((r) => [r.targetId, r._count._all]));
  const sorted = [...jobs].sort((a, b) => (reportCount.get(b.id) ?? 0) - (reportCount.get(a.id) ?? 0));

  return (
    <>
      <PageHeader title="Job posts" description="Active posts, with reported ones first. Removing a post hides it from students and notifies the author." />
      {sorted.length === 0 ? (
        <EmptyState title="No active job posts" />
      ) : (
        <ul className="space-y-3">
          {sorted.map((j) => (
            <li key={j.id}>
              <Card className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <Link href={`/jobs/${j.id}`} className="font-semibold text-indigo-800 hover:underline">{j.title}</Link>
                  <p className="text-sm text-slate-700">{j.company} · by {j.alumni.name ?? j.alumni.email} · {formatDate(j.createdAt, admin.timezone)}</p>
                  <p className="text-xs text-slate-600">{j._count.applications} application{j._count.applications === 1 ? "" : "s"}{reportCount.get(j.id) ? ` · ${reportCount.get(j.id)} open report(s)` : ""}</p>
                </div>
                <ActionForm action={removeJobAction} hidden={{ jobId: j.id }} submitLabel="Remove post" buttonVariant="danger" buttonSize="sm" />
              </Card>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
