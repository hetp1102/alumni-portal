import Link from "next/link";
import { notFound } from "next/navigation";
import { requireActive } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { SLOT_WINDOW_DAYS } from "@/lib/constants";
import { scoreMatch } from "@/lib/matching";
import { formatDateTime } from "@/lib/time";
import { ActionForm, Field } from "@/components/form";
import { Badge } from "@/components/ui/badge";
import { Card, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/empty-state";
import { bookSlotAction } from "./actions";
import { reportAction } from "../../jobs/actions";

export async function generateMetadata() {
  return { title: "Alumni profile" };
}

export default async function AlumniProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireActive("STUDENT");
  const { id } = await params;
  const now = new Date();
  const horizon = new Date(now.getTime() + SLOT_WINDOW_DAYS * 86_400_000);

  const alumnus = await prisma.user.findFirst({
    where: { id, role: "ALUMNI", status: "ACTIVE", deletedAt: null },
    include: {
      profile: true,
      slots: { where: { deletedAt: null, startsAt: { gt: now, lt: horizon }, booking: { is: null } }, orderBy: { startsAt: "asc" }, take: 30 },
    },
  });
  if (!alumnus) notFound();

  const [me, ratings] = await Promise.all([
    prisma.profile.findUnique({ where: { userId: user.id } }),
    prisma.sessionFeedback.aggregate({ where: { booking: { slot: { alumniId: id } } }, _avg: { rating: true }, _count: { _all: true } }),
  ]);
  const p = alumnus.profile;
  const match = scoreMatch(
    { skills: me?.skills ?? [], targetRoles: me?.targetRoles ?? [], targetCompanies: me?.targetCompanies ?? [], batchYear: me?.batchYear },
    { skills: p?.skills ?? [], company: p?.company, jobTitle: p?.jobTitle, batchYear: p?.batchYear },
    alumnus.slots.length,
  );

  return (
    <>
      <p className="mb-4 text-sm"><Link href="/alumni" className="text-indigo-800 underline">Back to search</Link></p>
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold">{alumnus.name ?? alumnus.email}</h1>
            <p className="text-slate-700">{p?.jobTitle} at {p?.company} · Batch {p?.batchYear}{p?.department ? ` · ${p.department}` : ""}</p>
            {p?.headline && <p className="mt-1 text-slate-600">{p.headline}</p>}
          </div>
          <div className="text-right">
            <Badge tone={match.score >= 60 ? "success" : match.score >= 30 ? "info" : "neutral"}>Match {match.score}/100</Badge>
            {ratings._count._all > 0 && <p className="mt-1 text-xs text-slate-600">{ratings._avg.rating?.toFixed(1)} / 5 from {ratings._count._all} session{ratings._count._all === 1 ? "" : "s"}</p>}
          </div>
        </div>
        {p?.bio && <p className="mt-4 whitespace-pre-line text-sm text-slate-800">{p.bio}</p>}
        {p?.skills.length ? <p className="mt-3 flex flex-wrap gap-2">{p.skills.map((s) => <Badge key={s}>{s}</Badge>)}</p> : null}
        {p?.linkedinUrl && <p className="mt-3 text-sm"><a className="text-indigo-800 underline" href={p.linkedinUrl} target="_blank" rel="noopener noreferrer">LinkedIn profile</a></p>}
        {match.reasons.length > 0 && (
          <div className="mt-4 border-t border-slate-200 pt-3">
            <p className="text-sm font-medium">Why this is a match</p>
            <ul className="mt-1 list-disc pl-5 text-sm">{match.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
          </div>
        )}
      </Card>

      <section className="mt-8" aria-labelledby="slots">
        <h2 id="slots" className="mb-1 text-lg font-semibold">Open slots</h2>
        <p className="mb-4 text-sm text-slate-600">Times are shown in your time zone ({user.timezone}).</p>
        {alumnus.slots.length === 0 ? (
          <EmptyState title="No open slots in the next 30 days" body="Check back soon, or look at other alumni with availability." action={{ href: "/alumni?available=1", label: "Show alumni with open slots" }} />
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {alumnus.slots.map((s) => (
              <li key={s.id}>
                <Card>
                  <CardTitle>{formatDateTime(s.startsAt, user.timezone)}</CardTitle>
                  <p className="text-xs text-slate-600">{Math.round((s.endsAt.getTime() - s.startsAt.getTime()) / 60000)} minutes</p>
                  <ActionForm action={bookSlotAction} hidden={{ slotId: s.id }} submitLabel="Book this slot" pendingLabel="Booking…" className="mt-3">
                    <Field name="topic" label="What would you like to practise? (optional)" maxLength={300} />
                  </ActionForm>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>

      <details className="mt-10 text-sm">
        <summary className="cursor-pointer text-slate-700">Report this profile</summary>
        <ActionForm action={reportAction} hidden={{ targetType: "USER", targetId: alumnus.id }} submitLabel="Send report" buttonVariant="outline" className="mt-3 max-w-md">
          <Field name="reason" label="What is wrong?" as="textarea" rows={3} required />
        </ActionForm>
      </details>
    </>
  );
}
