import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { verifyOtp } from "@/lib/otp";

/** Called by the Auth.js credentials provider after the code has been checked. */
export async function completeOtpLogin(emailRaw: string, code: string) {
  const email = emailRaw.trim().toLowerCase();
  if ((await verifyOtp(email, code)) !== "ok") return null;

  const isAdmin = env().ADMIN_EMAILS.includes(email);
  const adminFields = isAdmin ? ({ role: "ADMIN", status: "ACTIVE" } as const) : {};
  const now = new Date();

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing?.deletedAt || existing?.status === "SUSPENDED") return null;

  const user = existing
    ? await prisma.user.update({
        where: { id: existing.id },
        data: { emailVerifiedAt: existing.emailVerifiedAt ?? now, ...adminFields },
      })
    : await prisma.user.create({ data: { email, emailVerifiedAt: now, ...adminFields } });

  return { id: user.id, email: user.email, name: user.name, role: user.role };
}
