"use server";

import { redirect } from "next/navigation";
import { fail, formToObject, zodFail, type ActionState } from "@/lib/action";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { requireSignedIn } from "@/lib/authz";
import { onboardingSchema } from "@/lib/validation/auth";
import { notifyAdmins } from "@/lib/services/notifications";

export async function completeOnboardingAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireSignedIn();
  if (user.status !== "ONBOARDING") redirect("/dashboard");

  const parsed = onboardingSchema.safeParse(formToObject(fd));
  if (!parsed.success) return zodFail(parsed.error);
  const input = parsed.data;

  if (input.role === "STUDENT") {
    await prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: user.id }, data: { name: input.name, role: "STUDENT", status: "ACTIVE", timezone: input.timezone } });
      await tx.profile.upsert({ where: { userId: user.id }, create: { userId: user.id }, update: {} });
    });
    redirect("/profile?welcome=1");
  }

  // Alumni: the college email domain is the first check; admin approval is the second.
  const domain = user.email.split("@")[1] ?? "";
  const domains = env().ALUMNI_EMAIL_DOMAINS;
  if (domains.length === 0 || !domains.includes(domain)) {
    return fail(`Alumni must sign in with a college email (${domains.map((d) => `@${d}`).join(", ") || "not configured"}). Sign out and use that address.`);
  }

  await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id: user.id }, data: { name: input.name, role: "ALUMNI", status: "PENDING_VERIFICATION", timezone: input.timezone } });
    const details = { batchYear: input.batchYear, department: input.department, company: input.company, jobTitle: input.jobTitle, linkedinUrl: input.linkedinUrl ?? null };
    await tx.profile.upsert({ where: { userId: user.id }, create: { userId: user.id, ...details }, update: details });
    await tx.verificationRequest.create({ data: { userId: user.id, ...details } });
    await notifyAdmins(tx, { type: "VERIFICATION_REQUESTED", title: "New alumni verification request", body: `${input.name} (${input.company}, batch ${input.batchYear})`, href: "/admin/verifications" });
  });
  redirect("/pending");
}
