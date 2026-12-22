import { z } from "zod";
import { isValidTimeZone } from "@/lib/time";

export const emailSchema = z.string().trim().toLowerCase().email("Enter a valid email address").max(254);

export const requestOtpSchema = z.object({ email: emailSchema });

export const verifyOtpSchema = z.object({
  email: emailSchema,
  code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code"),
});

const linkedin = z
  .string()
  .trim()
  .max(300)
  .optional()
  .transform((v) => v || undefined)
  .pipe(
    z
      .string()
      .url("Enter a full URL")
      .regex(/^https:\/\/([a-z0-9-]+\.)?linkedin\.com\//i, "Must be a linkedin.com link")
      .optional(),
  );

const currentYear = new Date().getFullYear();

export const alumniDetailsShape = {
  batchYear: z.coerce.number().int().min(1950).max(currentYear, "Batch year cannot be in the future"),
  department: z.string().trim().min(2, "Required").max(100),
  company: z.string().trim().min(2, "Required").max(100),
  jobTitle: z.string().trim().min(2, "Required").max(100),
  linkedinUrl: linkedin,
};

export const alumniDetailsSchema = z.object(alumniDetailsShape);

const base = {
  name: z.string().trim().min(2, "Enter your full name").max(100),
  timezone: z.string().refine(isValidTimeZone, "Unknown time zone").default("UTC"),
};

export const onboardingSchema = z.discriminatedUnion("role", [
  z.object({ role: z.literal("STUDENT"), ...base }),
  z.object({ role: z.literal("ALUMNI"), ...base, ...alumniDetailsShape }),
]);

export type OnboardingInput = z.infer<typeof onboardingSchema>;
