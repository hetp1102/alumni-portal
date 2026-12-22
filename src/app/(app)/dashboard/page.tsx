import Link from "next/link";
import { redirect } from "next/navigation";
import { requireActive } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { MAX_ACTIVE_REFERRALS } from "@/lib/constants";
import { ACTIVE_STATUSES } from "@/lib/referral-machine";
import { formatDateTime } from "@/lib/time";
import { Card, CardTitle } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { PageHeader } from "@/components/empty-state";

export const metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const user = await requireActive();
  if (user.role === "ADMIN") redirect("/admin");
  const now = new Date();
  const isStudent = user.role === "STUDENT";

  const sessionWhere = isStudent ? { studentId: user.id, slot: { startsAt: { gt: now } } } : { slot: { alumniId: user.id, startsAt: { gt: now } } };
  const [nextSession, upcomingCount, profile, activeReferrals, openSlots, incoming] = await Promise.all([
    prisma.booking.findFirst({ where: sessionWhere, include: { slot: { include: { alumni: true } }, student: true }, orderBy: { slot: { startsAt: "asc" } } }),
    prisma.booking.count({ where: sessionWhere }),
    prisma.profile.findUnique({ where: { userId: user.id } }),
    isStudent ? prisma.referralApplication.count({ where: { studentId: user.id, status: { in: ACTIVE_STATUSES } } }) : Promise.resolve(0),
    !isStudent ? prisma.availabilitySlot.count({ where: { alumniId: user.id, deletedAt: null, startsAt: { gt: now }, booking: { is: null } } }) : Promise.resolve(0),
    !isStudent ? prisma.referralApplication.count({ where: { jobPost: { alumniId: user.id }, status: "APPLIED" } }) : Promise.resolve(0),
  ]);

  const other = nextSession ? (isStudent ? nextSession.slot.alumni : nextSession.student) : null;

  return (
    <>
      <PageHeader title={`Hello, ${user.name?.split(" ")[0] ?? "there"}`} description={isStudent ? "Find an alumnus, book a mock interview and ask for a referral." : "Share your time and help students get their first break."} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardTitle>Next session</CardTitle>
          {nextSession && other ? (
            <p className="mt-2 text-sm">{formatDateTime(nextSession.slot.startsAt, user.timezone)} with <strong>{other.name ?? other.email}</strong></p>
          ) : (
            <p className="mt-2 text-sm text-slate-600">{isStudent ? "No sessions booked yet." : "No sessions booked yet. Students can book once you add open slots."}</p>
          )}
          <p className="mt-1 text-xs text-slate-600">{upcomingCount} upcoming</p>
          <Link href={isStudent && !nextSession ? "/alumni" : "/sessions"} className={buttonVariants({ variant: "outline", size: "sm", className: "mt-3" })}>
            {isStudent && !nextSession ? "Find an alumnus" : "View sessions"}
          </Link>
        </Card>

        {isStudent ? (
          <Card>
            <CardTitle>Referral requests</CardTitle>
            <p className="mt-2 text-sm">{activeReferrals} of {MAX_ACTIVE_REFERRALS} active requests used.</p>
            {!profile?.resumeKey && <p className="mt-1 text-sm text-amber-900">Upload your resume before you apply for a referral.</p>}
            <Link href={profile?.resumeKey ? "/jobs" : "/profile"} className={buttonVariants({ variant: "outline", size: "sm", className: "mt-3" })}>
              {profile?.resumeKey ? "Browse jobs" : "Add resume"}
            </Link>
          </Card>
        ) : (
          <Card>
            <CardTitle>Referral requests</CardTitle>
            <p className="mt-2 text-sm">{incoming} new request{incoming === 1 ? "" : "s"} waiting for your review.</p>
            <Link href="/referrals" className={buttonVariants({ variant: "outline", size: "sm", className: "mt-3" })}>Open referrals</Link>
          </Card>
        )}

        {!isStudent && (
          <Card>
            <CardTitle>Availability</CardTitle>
            <p className="mt-2 text-sm">{openSlots} open slot{openSlots === 1 ? "" : "s"} students can book.</p>
            <Link href="/availability" className={buttonVariants({ variant: "outline", size: "sm", className: "mt-3" })}>Manage slots</Link>
          </Card>
        )}
        <Card>
          <CardTitle>Your profile</CardTitle>
          <p className="mt-2 text-sm text-slate-700">{profile?.skills.length ? `${profile.skills.length} skills listed.` : "Add skills and target roles so matches improve."}</p>
          <Link href="/profile" className={buttonVariants({ variant: "outline", size: "sm", className: "mt-3" })}>Edit profile</Link>
        </Card>
      </div>
    </>
  );
}
