"use server";

import { redirect } from "next/navigation";
import { AuthError } from "next-auth";
import { signIn } from "@/auth";
import { fail, formToObject, zodFail, type ActionState } from "@/lib/action";
import { env } from "@/lib/env";
import { issueOtp } from "@/lib/otp";
import { getClientIp, rateLimit } from "@/lib/rate-limit";
import { sendEmail } from "@/lib/email";
import { otpEmail } from "@/lib/emails";
import { requestOtpSchema, verifyOtpSchema } from "@/lib/validation/auth";

export async function requestOtpAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = requestOtpSchema.safeParse(formToObject(fd));
  if (!parsed.success) return zodFail(parsed.error);
  const { email } = parsed.data;

  const studentDomains = env().STUDENT_EMAIL_DOMAINS;
  const domain = email.split("@")[1] ?? "";
  const isAdmin = env().ADMIN_EMAILS.includes(email);
  const allowedDomain = studentDomains.length === 0 || studentDomains.includes(domain) || env().ALUMNI_EMAIL_DOMAINS.includes(domain);
  if (!allowedDomain && !isAdmin) {
    return fail("Use your college email address to sign in.", { email: ["This email domain is not accepted"] });
  }

  const ip = await getClientIp();
  const [byEmail, byIp] = await Promise.all([
    rateLimit(`otp:email:${email}`, 5, 3600),
    rateLimit(`otp:ip:${ip}`, env().OTP_IP_LIMIT_PER_HOUR, 3600),
  ]);
  if (!byEmail.ok || !byIp.ok) return fail("Too many code requests. Please wait before trying again.");

  const code = await issueOtp(email);
  try {
    await sendEmail({ to: email, ...otpEmail(code) });
  } catch (err) {
    console.error("[otp] email failed", err);
    return fail("We could not send the email. Try again in a moment.");
  }
  redirect(`/login/verify?email=${encodeURIComponent(email)}`);
}

export async function verifyOtpAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = verifyOtpSchema.safeParse(formToObject(fd));
  if (!parsed.success) return zodFail(parsed.error);

  const ip = await getClientIp();
  const [byIp, byEmail] = await Promise.all([
    rateLimit(`verify:ip:${ip}`, env().VERIFY_IP_LIMIT_PER_15M, 900),
    rateLimit(`verify:email:${parsed.data.email}`, 10, 900),
  ]);
  if (!byIp.ok || !byEmail.ok) return fail("Too many attempts. Wait a few minutes, then request a new code.");

  try {
    await signIn("credentials", { ...parsed.data, redirectTo: "/dashboard" });
  } catch (err) {
    if (err instanceof AuthError) return fail("That code is wrong or has expired. Request a new one.");
    throw err; // the success path throws a redirect, which must propagate
  }
  return null;
}
