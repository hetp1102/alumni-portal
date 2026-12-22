import { requireActive } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { formatDateTime } from "@/lib/time";
import { ActionForm, Field } from "@/components/form";
import { Badge } from "@/components/ui/badge";
import { Card, CardTitle } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/empty-state";
import { createSlotAction, deleteSlotAction } from "./actions";

export const metadata = { title: "Availability" };

export default async function AvailabilityPage() {
  const user = await requireActive("ALUMNI");
  const slots = await prisma.availabilitySlot.findMany({
    where: { alumniId: user.id, deletedAt: null, startsAt: { gt: new Date() } },
    include: { booking: { include: { student: true } } },
    orderBy: { startsAt: "asc" },
    take: 100,
  });

  return (
    <>
      <PageHeader title="Availability" description={`Add the times you can host a session. Times are in your time zone (${user.timezone}); change it on your profile.`} />
      <Card>
        <CardTitle>Add a slot</CardTitle>
        <ActionForm action={createSlotAction} submitLabel="Add slot" pendingLabel="Adding…" resetOnSuccess className="mt-3">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field name="startsLocal" label="Start" type="datetime-local" required />
            <Field name="durationMin" label="Duration" as="select" defaultValue="45" options={[{ value: "30", label: "30 minutes" }, { value: "45", label: "45 minutes" }, { value: "60", label: "60 minutes" }]} />
          </div>
        </ActionForm>
      </Card>

      <h2 className="mb-3 mt-8 text-lg font-semibold">Upcoming slots</h2>
      {slots.length === 0 ? (
        <EmptyState title="You have no upcoming slots" body="Students can only book times you add here." />
      ) : (
        <ul className="space-y-3">
          {slots.map((s) => (
            <li key={s.id}>
              <Card className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-medium">{formatDateTime(s.startsAt, user.timezone)}</p>
                  <p className="text-sm text-slate-600">{Math.round((s.endsAt.getTime() - s.startsAt.getTime()) / 60000)} minutes</p>
                </div>
                {s.booking ? (
                  <Badge tone="success">Booked by {s.booking.student.name ?? s.booking.student.email}</Badge>
                ) : (
                  <div className="flex items-center gap-3">
                    <Badge>Open</Badge>
                    <ActionForm action={deleteSlotAction} hidden={{ slotId: s.id }} submitLabel="Remove" buttonVariant="outline" buttonSize="sm" />
                  </div>
                )}
              </Card>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
