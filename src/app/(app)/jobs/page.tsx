import Link from "next/link";
import { requireActive } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { formatDate } from "@/lib/time";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/empty-state";

export const metadata = { title: "Jobs" };

export default async function JobsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const user = await requireActive("STUDENT", "ALUMNI");
  const { q = "" } = await searchParams;
  const jobs = await prisma.jobPost.findMany({
    where: {
      status: "ACTIVE",
      deletedAt: null,
      alumni: { status: "ACTIVE", deletedAt: null },
      ...(q ? { OR: [{ title: { contains: q, mode: "insensitive" } }, { company: { contains: q, mode: "insensitive" } }, { location: { contains: q, mode: "insensitive" } }] } : {}),
    },
    include: { alumni: true },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return (
    <>
      <PageHeader title="Jobs" description="Roles posted by alumni who can refer you. Apply to ask for a referral.">
        {user.role === "ALUMNI" && <Link href="/jobs/new" className={buttonVariants()}>Post a job</Link>}
      </PageHeader>
      <form method="get" className="mb-6 flex gap-2" role="search">
        <label htmlFor="q" className="sr-only">Search jobs</label>
        <input id="q" name="q" defaultValue={q} placeholder="Title, company or location" className="min-h-11 flex-1 rounded-md border border-slate-400 bg-white px-3" />
        <Button type="submit">Search</Button>
      </form>
      {jobs.length === 0 ? (
        <EmptyState title={q ? "No jobs match your search" : "No jobs posted yet"} body={user.role === "ALUMNI" ? "Post the first role your team is hiring for." : "Alumni post roles here. Check back soon."} action={user.role === "ALUMNI" ? { href: "/jobs/new", label: "Post a job" } : undefined} />
      ) : (
        <ul className="space-y-3">
          {jobs.map((j) => (
            <li key={j.id}>
              <Card>
                <Link href={`/jobs/${j.id}`} className="text-lg font-semibold text-indigo-800 hover:underline">{j.title}</Link>
                <p className="text-sm text-slate-700">{j.company} · {j.location}</p>
                <p className="mt-1 text-xs text-slate-600">Posted by {j.alumni.name ?? "an alumnus"} on {formatDate(j.createdAt, user.timezone)}</p>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
