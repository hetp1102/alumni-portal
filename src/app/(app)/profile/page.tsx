import { requireActive } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { formatDate } from "@/lib/time";
import { ActionForm, Field } from "@/components/form";
import { Card, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/empty-state";
import { ResumeUploader } from "./resume-uploader";
import { updateProfileAction } from "./actions";

export const metadata = { title: "Profile" };

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const user = await requireActive("STUDENT", "ALUMNI");
  const { welcome } = await searchParams;
  const p = await prisma.profile.findUnique({ where: { userId: user.id } });
  const isAlumni = user.role === "ALUMNI";
  const zones = typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : ["UTC"];
  const tzOptions = [...new Set(["UTC", user.timezone, ...zones])].map((z) => ({ value: z, label: z }));

  return (
    <>
      <PageHeader title="Your profile" description={isAlumni ? "Students see this when they search for mentors." : "Skills, target roles and companies drive how alumni are matched to you."} />
      {welcome && <p role="status" className="mb-4 rounded-md bg-green-50 px-3 py-2 text-sm text-green-900">Your account is ready. Complete your profile to get better matches.</p>}

      <div className="space-y-6">
        <Card>
          <CardTitle>Resume</CardTitle>
          <div className="mt-3">
            <ResumeUploader current={p?.resumeKey && p.resumeName && p.resumeUploadedAt ? { name: p.resumeName, uploadedAt: formatDate(p.resumeUploadedAt, user.timezone) } : null} />
          </div>
        </Card>

        <Card>
          <CardTitle>Details</CardTitle>
          <ActionForm action={updateProfileAction} submitLabel="Save profile" pendingLabel="Saving…" className="mt-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field name="name" label="Full name" defaultValue={user.name} required />
              <Field name="timezone" label="Time zone" as="select" defaultValue={user.timezone} options={tzOptions} hint="All session times are shown in this zone." />
            </div>
            <Field name="headline" label="Headline" defaultValue={p?.headline} placeholder={isAlumni ? "Backend engineer helping students crack system design" : "Final-year CS student interested in backend roles"} />
            <Field name="bio" label="About" as="textarea" defaultValue={p?.bio} maxLength={1000} />
            <Field name="skills" label="Skills" defaultValue={p?.skills.join(", ")} hint="Comma separated, for example: React, SQL, System design" />
            {!isAlumni && (
              <>
                <Field name="targetRoles" label="Target roles" defaultValue={p?.targetRoles.join(", ")} hint="For example: Backend engineer, Data analyst" />
                <Field name="targetCompanies" label="Target companies" defaultValue={p?.targetCompanies.join(", ")} hint="For example: Google, Razorpay" />
              </>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field name="batchYear" label={isAlumni ? "Batch (graduation year)" : "Expected graduation year"} type="number" defaultValue={p?.batchYear} required={isAlumni} />
              <Field name="department" label="Department" defaultValue={p?.department} />
              {isAlumni && (
                <>
                  <Field name="company" label="Current company" defaultValue={p?.company} required />
                  <Field name="jobTitle" label="Current role" defaultValue={p?.jobTitle} required />
                </>
              )}
            </div>
            <Field name="linkedinUrl" label="LinkedIn URL" type="url" defaultValue={p?.linkedinUrl} />
          </ActionForm>
        </Card>
      </div>
    </>
  );
}
