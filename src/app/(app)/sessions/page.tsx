import { requireActive } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { formatDateTime } from "@/lib/time";
import { ActionForm, Field } from "@/components/form";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/empty-state";
import { cancelBookingAction, submitFeedbackAction } from "./actions";

export const metadata = { title: "Sessions" };

const stars = [5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: `${n} ${n === 5 ? "(excellent)" : n === 1 ? "(poor)" : ""}`.trim() }));

export default async function SessionsPage() {
  const user = await requireActive("STUDENT", "ALUMNI");
  const isStudent = user.role === "STUDENT";
  const now = new Date();

  const bookings = await prisma.booking.findMany({
    where: isStudent ? { studentId: user.id } : { slot: { alumniId: user.id } },
    include: { slot: { include: { alumni: true } }, student: true, feedback: true },
    orderBy: { slot: { startsAt: "asc" } },
  });
  const upcoming = bookings.filter((b) => b.slot.endsAt > now);
  const past = bookings.filter((b) => b.slot.endsAt <= now).reverse();

  return (
    <>
      <PageHeader title="Sessions" description={`Times are shown in your time zone (${user.timezone}).`} />

      <h2 className="mb-3 text-lg font-semibold">Upcoming</h2>
      {upcoming.length === 0 ? (
        <EmptyState title="No upcoming sessions" body={isStudent ? "Find an alumnus with open slots and book a mock interview." : "Add availability so students can book you."} action={isStudent ? { href: "/alumni?available=1", label: "Find alumni with open slots" } : { href: "/availability", label: "Add availability" }} />
      ) : (
        <ul className="space-y-3">
          {upcoming.map((b) => {
            const other = isStudent ? b.slot.alumni : b.student;
            return (
              <li key={b.id}>
                <Card className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-medium">{formatDateTime(b.slot.startsAt, user.timezone)}</p>
                    <p className="text-sm text-slate-700">with {other.name ?? other.email}</p>
                    {b.topic && <p className="text-sm text-slate-600">Topic: {b.topic}</p>}
                  </div>
                  <ActionForm action={cancelBookingAction} hidden={{ bookingId: b.id }} submitLabel="Cancel session" buttonVariant="outline" buttonSize="sm" />
                </Card>
              </li>
            );
          })}
        </ul>
      )}

      <h2 className="mb-3 mt-10 text-lg font-semibold">Past</h2>
      {past.length === 0 ? (
        <p className="text-sm text-slate-600">Completed sessions will appear here.</p>
      ) : (
        <ul className="space-y-3">
          {past.map((b) => {
            const other = isStudent ? b.slot.alumni : b.student;
            return (
              <li key={b.id}>
                <Card>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-medium">{formatDateTime(b.slot.startsAt, user.timezone)}</p>
                      <p className="text-sm text-slate-700">with {other.name ?? other.email}</p>
                    </div>
                    {b.feedback ? <Badge tone="success">Rated {b.feedback.rating}/5</Badge> : <Badge>No feedback yet</Badge>}
                  </div>
                  {b.feedback && !isStudent && (
                    <dl className="mt-3 grid gap-1 text-sm sm:grid-cols-3">
                      <div><dt className="text-slate-600">Helpfulness</dt><dd>{b.feedback.helpfulness}/5</dd></div>
                      <div><dt className="text-slate-600">Preparedness</dt><dd>{b.feedback.preparedness}/5</dd></div>
                      <div><dt className="text-slate-600">Would recommend</dt><dd>{b.feedback.wouldRecommend ? "Yes" : "No"}</dd></div>
                      {b.feedback.comments && <div className="sm:col-span-3"><dt className="text-slate-600">Comments</dt><dd>{b.feedback.comments}</dd></div>}
                    </dl>
                  )}
                  {isStudent && !b.feedback && (
                    <details className="mt-3">
                      <summary className="cursor-pointer text-sm font-medium text-indigo-800">Leave feedback</summary>
                      <ActionForm action={submitFeedbackAction} hidden={{ bookingId: b.id }} submitLabel="Send feedback" pendingLabel="Sending…" className="mt-3">
                        <div className="grid gap-4 sm:grid-cols-3">
                          <Field name="rating" label="Overall rating" as="select" defaultValue="5" options={stars} />
                          <Field name="helpfulness" label="How helpful was it?" as="select" defaultValue="5" options={stars} />
                          <Field name="preparedness" label="How prepared was the alumnus?" as="select" defaultValue="5" options={stars} />
                        </div>
                        <Field name="wouldRecommend" label="Would you recommend this alumnus to others?" as="select" defaultValue="yes" options={[{ value: "yes", label: "Yes" }, { value: "no", label: "No" }]} />
                        <Field name="comments" label="Comments (optional)" as="textarea" rows={3} maxLength={1000} />
                      </ActionForm>
                    </details>
                  )}
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
