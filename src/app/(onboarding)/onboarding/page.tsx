import { redirect } from "next/navigation";
import { requireSignedIn } from "@/lib/authz";
import { env } from "@/lib/env";
import { PageHeader } from "@/components/empty-state";
import { OnboardingForm } from "./onboarding-form";
import { completeOnboardingAction } from "./actions";

export const metadata = { title: "Set up your account" };

export default async function OnboardingPage() {
  const user = await requireSignedIn();
  if (user.status !== "ONBOARDING") redirect("/dashboard");
  return (
    <>
      <PageHeader title="Welcome" description={`You are signed in as ${user.email}. Tell us who you are so we can set things up.`} />
      <OnboardingForm action={completeOnboardingAction} alumniDomains={env().ALUMNI_EMAIL_DOMAINS} />
    </>
  );
}
