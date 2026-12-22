import { redirect } from "next/navigation";
import { requireSignedIn } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { ActionForm, Field } from "@/components/form";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/empty-state";
import { reapplyAction } from "./actions";

export const metadata = { title: "Verification status" };

export default async function PendingPage() {
  const user = await requireSignedIn();
  if (user.status === "ONBOARDING") redirect("/onboarding");
  if (user.status !== "PENDING_VERIFICATION") redirect("/dashboard");

  const request = await prisma.verificationRequest.findFirst({ where: { userId: user.id }, orderBy: { createdAt: "desc" } });
  const rejected = request?.status === "REJECTED";

  return (
    <>
      <PageHeader title={rejected ? "Your request needs changes" : "Waiting for admin approval"} description={rejected ? undefined : "You will get a notification as soon as an admin reviews your request. Until then you cannot appear in search or host sessions."} />
      <Card>
        <div className="flex items-center gap-2">
          <Badge tone={rejected ? "danger" : "warning"}>{rejected ? "Rejected" : "Pending review"}</Badge>
          {request && <span className="text-sm text-slate-600">{request.company}, {request.jobTitle}, batch {request.batchYear}</span>}
        </div>
        {rejected && request?.reviewNote && (
          <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-900">
            <strong>Reviewer note:</strong> {request.reviewNote}
          </p>
        )}
      </Card>

      {rejected && request && (
        <Card className="mt-6">
          <h2 className="mb-3 font-semibold">Update your details and apply again</h2>
          <ActionForm action={reapplyAction} submitLabel="Re-submit for approval" pendingLabel="Submitting…">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field name="batchYear" label="Batch (graduation year)" type="number" defaultValue={request.batchYear} required />
              <Field name="department" label="Department" defaultValue={request.department} required />
              <Field name="company" label="Current company" defaultValue={request.company} required />
              <Field name="jobTitle" label="Current role" defaultValue={request.jobTitle} required />
            </div>
            <Field name="linkedinUrl" label="LinkedIn URL (optional)" type="url" defaultValue={request.linkedinUrl} />
          </ActionForm>
        </Card>
      )}
    </>
  );
}
