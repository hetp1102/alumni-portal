import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { OTP_MAX_ATTEMPTS, OTP_TTL_MS } from "@/lib/constants";

export function generateCode(): string {
  const fixed = env().E2E_FIXED_OTP;
  // Test hook. Never honoured in production builds.
  if (fixed && process.env.NODE_ENV !== "production") return fixed;
  return randomInt(0, 1_000_000).toString().padStart(6, "0");
}

export function hashCode(email: string, code: string): string {
  return createHmac("sha256", env().AUTH_SECRET).update(`${email.toLowerCase()}:${code}`).digest("hex");
}

export function hashesEqual(a: string, b: string): boolean {
  const left = Buffer.from(a, "hex");
  const right = Buffer.from(b, "hex");
  return left.length === right.length && timingSafeEqual(left, right);
}

export function isExpired(expiresAt: Date, now = new Date()): boolean {
  return expiresAt.getTime() <= now.getTime();
}

/** Creates a fresh code and invalidates any earlier unused ones for the address. */
export async function issueOtp(email: string): Promise<string> {
  const code = generateCode();
  await prisma.$transaction([
    prisma.otpCode.updateMany({ where: { email, consumedAt: null }, data: { consumedAt: new Date() } }),
    prisma.otpCode.create({
      data: { email, codeHash: hashCode(email, code), expiresAt: new Date(Date.now() + OTP_TTL_MS) },
    }),
  ]);
  return code;
}

/** Single-use, attempt-limited verification. Returns "invalid" for every failure mode on purpose. */
export async function verifyOtp(email: string, code: string): Promise<"ok" | "invalid"> {
  const record = await prisma.otpCode.findFirst({
    where: { email, consumedAt: null },
    orderBy: { createdAt: "desc" },
  });
  if (!record || isExpired(record.expiresAt) || record.attempts >= OTP_MAX_ATTEMPTS) return "invalid";

  // Count the attempt first, conditionally, so parallel guesses cannot exceed the limit.
  const counted = await prisma.otpCode.updateMany({
    where: { id: record.id, consumedAt: null, attempts: { lt: OTP_MAX_ATTEMPTS } },
    data: { attempts: { increment: 1 } },
  });
  if (counted.count !== 1) return "invalid";
  if (!hashesEqual(record.codeHash, hashCode(email, code))) return "invalid";

  const consumed = await prisma.otpCode.updateMany({
    where: { id: record.id, consumedAt: null },
    data: { consumedAt: new Date() },
  });
  return consumed.count === 1 ? "ok" : "invalid";
}
