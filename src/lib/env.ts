import { z } from "zod";

const csv = z
  .string()
  .default("")
  .transform((s) =>
    s
      .split(",")
      .map((x) => x.trim().toLowerCase())
      .filter(Boolean),
  );

const schema = z.object({
  DATABASE_URL: z.string().min(1),
  DIRECT_URL: z.string().optional(),
  AUTH_SECRET: z.string().min(16, "AUTH_SECRET must be at least 16 characters"),
  APP_URL: z.string().url().default("http://localhost:3000"),
  ALUMNI_EMAIL_DOMAINS: csv,
  STUDENT_EMAIL_DOMAINS: csv,
  ADMIN_EMAILS: csv,
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().default("Alumni Portal <onboarding@resend.dev>"),
  R2_ACCOUNT_ID: z.string().optional(),
  R2_ACCESS_KEY_ID: z.string().optional(),
  R2_SECRET_ACCESS_KEY: z.string().optional(),
  R2_BUCKET: z.string().optional(),
  CRON_SECRET: z.string().optional(),
  OTP_IP_LIMIT_PER_HOUR: z.coerce.number().int().positive().default(10),
  VERIFY_IP_LIMIT_PER_15M: z.coerce.number().int().positive().default(10),
  E2E_FIXED_OTP: z
    .string()
    .regex(/^\d{6}$/)
    .optional(),
});

export type Env = z.infer<typeof schema>;

let cached: Env | undefined;

/** Validated environment. Throws a readable error when something required is missing. */
export function env(): Env {
  if (cached) return cached;
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const problems = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`Invalid environment configuration: ${problems}`);
  }
  cached = parsed.data;
  return cached;
}
