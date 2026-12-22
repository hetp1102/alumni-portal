import Link from "next/link";
import { requireActive } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { SLOT_WINDOW_DAYS } from "@/lib/constants";
import { scoreMatch } from "@/lib/matching";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/empty-state";

export const metadata = { title: "Find alumni" };

type Search = { q?: string; company?: string; skill?: string; available?: string };

export default async function AlumniSearchPage({ searchParams }: { searchParams: Promise<Search> }) {
  const user = await requireActive("STUDENT");
  const { q = "", company = "", skill = "", available } = await searchParams;
  const now = new Date();
  const horizon = new Date(now.getTime() + SLOT_WINDOW_DAYS * 86_400_000);

  const [me, alumni] = await Promise.all([
    prisma.profile.findUnique({ where: { userId: user.id } }),
    prisma.user.findMany({
      where: { role: "ALUMNI", status: "ACTIVE", deletedAt: null },
      include: {
        profile: true,
        slots: { where: { deletedAt: null, startsAt: { gt: now, lt: horizon }, booking: { is: null } }, select: { id: true } },
      },
      take: 300,
    }),
  ]);

  const has = (value: string | null | undefined, needle: string) => (value ?? "").toLowerCase().includes(needle.toLowerCase());
  const student = { skills: me?.skills ?? [], targetRoles: me?.targetRoles ?? [], targetCompanies: me?.targetCompanies ?? [], batchYear: me?.batchYear };

  const results = alumni
    .filter((a) => !q || has(a.name, q) || has(a.profile?.company, q) || has(a.profile?.jobTitle, q) || has(a.profile?.headline, q))
    .filter((a) => !company || has(a.profile?.company, company))
    .filter((a) => !skill || (a.profile?.skills ?? []).some((s) => has(s, skill)))
    .filter((a) => available !== "1" || a.slots.length > 0)
    .map((a) => ({ a, match: scoreMatch(student, { skills: a.profile?.skills ?? [], company: a.profile?.company, jobTitle: a.profile?.jobTitle, batchYear: a.profile?.batchYear }, a.slots.length) }))
    .sort((x, y) => y.match.score - x.match.score || (x.a.name ?? "").localeCompare(y.a.name ?? ""))
    .slice(0, 30);

  const profileThin = (me?.skills.length ?? 0) === 0 && (me?.targetRoles.length ?? 0) === 0 && (me?.targetCompanies.length ?? 0) === 0;

  return (
    <>
      <PageHeader title="Find alumni" description="Ranked by how well each alumnus fits your skills, target roles and companies, batch and availability." />
      {profileThin && (
        <p className="mb-4 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
          Your profile has no skills or targets yet, so matches are mostly based on availability. <Link className="underline" href="/profile">Complete your profile</Link> for better results.
        </p>
      )}
      <form method="get" className="mb-6 grid gap-3 rounded-lg border border-slate-300 bg-white p-4 sm:grid-cols-4">
        <div className="sm:col-span-2">
          <label htmlFor="q" className="mb-1 block text-sm font-medium">Search</label>
          <input id="q" name="q" defaultValue={q} placeholder="Name, company or role" className="w-full rounded-md border border-slate-400 px-3 py-2" />
        </div>
        <div>
          <label htmlFor="company" className="mb-1 block text-sm font-medium">Company</label>
          <input id="company" name="company" defaultValue={company} className="w-full rounded-md border border-slate-400 px-3 py-2" />
        </div>
        <div>
          <label htmlFor="skill" className="mb-1 block text-sm font-medium">Skill</label>
          <input id="skill" name="skill" defaultValue={skill} className="w-full rounded-md border border-slate-400 px-3 py-2" />
        </div>
        <label className="flex min-h-11 items-center gap-2 text-sm sm:col-span-3">
          <input type="checkbox" name="available" value="1" defaultChecked={available === "1"} className="h-4 w-4 accent-indigo-700" />
          Only show alumni with open slots
        </label>
        <Button type="submit">Search</Button>
      </form>

      {results.length === 0 ? (
        <EmptyState title="No alumni match these filters" body="Try removing a filter. New alumni appear here once an admin approves them." action={{ href: "/alumni", label: "Clear filters" }} />
      ) : (
        <ul className="space-y-4">
          {results.map(({ a, match }) => (
            <li key={a.id}>
              <Card>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-semibold">{a.name ?? a.email}</h2>
                    <p className="text-sm text-slate-700">{a.profile?.jobTitle} at {a.profile?.company} · Batch {a.profile?.batchYear}</p>
                    {a.profile?.headline && <p className="mt-1 text-sm text-slate-600">{a.profile.headline}</p>}
                  </div>
                  <div className="text-right">
                    <Badge tone={match.score >= 60 ? "success" : match.score >= 30 ? "info" : "neutral"}>Match {match.score}/100</Badge>
                    <p className="mt-1 text-xs text-slate-600">{a.slots.length} open slot{a.slots.length === 1 ? "" : "s"}</p>
                  </div>
                </div>
                {match.reasons.length > 0 && (
                  <ul className="mt-3 list-disc space-y-0.5 pl-5 text-sm text-slate-800">
                    {match.reasons.map((r) => <li key={r}>{r}</li>)}
                  </ul>
                )}
                <Link href={`/alumni/${a.id}`} className={buttonVariants({ variant: "outline", size: "sm", className: "mt-4" })}>View profile and slots</Link>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
