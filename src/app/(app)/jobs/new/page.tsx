import { requireActive } from "@/lib/authz";
import { ActionForm, Field } from "@/components/form";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/empty-state";
import { createJobAction } from "../actions";

export const metadata = { title: "Post a job" };

export default async function NewJobPage() {
  await requireActive("ALUMNI");
  return (
    <>
      <PageHeader title="Post a job" description="Students can ask you for a referral to this role. You decide how far each request goes." />
      <Card>
        <ActionForm action={createJobAction} submitLabel="Publish job" pendingLabel="Publishing…">
          <Field name="title" label="Job title" required />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field name="company" label="Company" required />
            <Field name="location" label="Location" placeholder="Bengaluru, Remote…" required />
          </div>
          <Field name="description" label="Description" as="textarea" rows={8} required hint="What the role involves, what you look for, and how referrals work at your company." />
        </ActionForm>
      </Card>
    </>
  );
}
