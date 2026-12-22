import { prisma } from "@/lib/db";
import { requireActive } from "@/lib/authz";
import { STATUS_LABEL } from "@/lib/referral-machine";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/empty-state";

export const metadata = { title: "Analytics" };

function Stat({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <Card>
      <dt className="text-sm text-slate-600">{label}</dt>
      <dd className="mt-1 text-3xl font-semibold tabular-nums">{value}</dd>
      {hint && <p className="mt-1 text-xs text-slate-600">{hint}</p>}
    </Card>
  );
}

function Bars({ title, rows }: { title: string; rows: { label: string; value: number }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <Card>
      <h2 className="mb-3 font-semibold">{title}</h2>
      <ul className="space-y-2">
        {rows.map((r) => (
          <li key={r.label} className="text-sm">
            <div className="flex justify-between"><span>{r.label}</span><span className="tabular-nums font-medium">{r.value}</span></div>
            <div className="mt-1 h-2 rounded bg-slate-200" role="presentation"><div className="h-2 rounded bg-indigo-700" style={{ width: `${(r.value / max) * 100}%` }} /></div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export default async function AdminHome() {
  await requireActive("ADMIN");
  const now = new Date();
  const [roles, pendingVerifications, openReports, activeJobs, bookingsTotal, upcoming, completed, feedback, referralGroups, newUsers] = await Promise.all([
    prisma.user.groupBy({ by: ["role"], where: { deletedAt: null, status: "ACTIVE" }, _count: { _all: true } }),
    prisma.verificationRequest.count({ where: { status: "PENDING" } }),
    prisma.report.count({ where: { status: "OPEN" } }),
    prisma.jobPost.count({ where: { status: "ACTIVE", deletedAt: null } }),
    prisma.booking.count(),
    prisma.booking.count({ where: { slot: { startsAt: { gt: now } } } }),
    prisma.booking.count({ where: { slot: { endsAt: { lte: now } } } }),
    prisma.sessionFeedback.aggregate({ _avg: { rating: true, helpfulness: true }, _count: { _all: true } }),
    prisma.referralApplication.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.user.count({ where: { createdAt: { gt: new Date(now.getTime() - 7 * 86_400_000) } } }),
  ]);
  const roleCount = (r: string) => roles.find((x) => x.role === r)?._count._all ?? 0;
  const referralRows = (["APPLIED", "RESUME_REVIEWED", "REFERRED", "INTERVIEWING", "HIRED", "REJECTED", "WITHDRAWN"] as const).map((s) => ({ label: STATUS_LABEL[s], value: referralGroups.find((g) => g.status === s)?._count._all ?? 0 }));
  const totalReferrals = referralRows.reduce((n, r) => n + r.value, 0);
  const hired = referralRows.find((r) => r.label === "Hired")?.value ?? 0;

  return (
    <>
      <PageHeader title="Analytics" description="A snapshot of how the portal is being used." />
      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Active students" value={roleCount("STUDENT")} hint={`${newUsers} new accounts this week`} />
        <Stat label="Verified alumni" value={roleCount("ALUMNI")} hint={`${pendingVerifications} waiting for approval`} />
        <Stat label="Sessions booked" value={bookingsTotal} hint={`${upcoming} upcoming, ${completed} completed`} />
        <Stat label="Average rating" value={feedback._avg.rating ? feedback._avg.rating.toFixed(1) : "–"} hint={`${feedback._count._all} feedback response${feedback._count._all === 1 ? "" : "s"}`} />
        <Stat label="Active job posts" value={activeJobs} />
        <Stat label="Referral requests" value={totalReferrals} hint={`${hired} hired`} />
        <Stat label="Open reports" value={openReports} />
        <Stat label="Helpfulness" value={feedback._avg.helpfulness ? feedback._avg.helpfulness.toFixed(1) : "–"} hint="Average out of 5" />
      </dl>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Bars title="Referral pipeline" rows={referralRows} />
        <Bars title="Sessions" rows={[{ label: "Upcoming", value: upcoming }, { label: "Completed", value: completed }, { label: "With feedback", value: feedback._count._all }]} />
      </div>
    </>
  );
}
