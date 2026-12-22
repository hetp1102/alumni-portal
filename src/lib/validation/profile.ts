import { z } from "zod";
import { isValidTimeZone } from "@/lib/time";
import { MAX_RESUME_BYTES } from "@/lib/constants";

export function splitList(input?: string): string[] {
  const seen = new Map<string, string>();
  for (const part of (input ?? "").split(",")) {
    const v = part.trim();
    if (v && !seen.has(v.toLowerCase())) seen.set(v.toLowerCase(), v);
  }
  return [...seen.values()];
}

const list = (max: number) =>
  z
    .string()
    .optional()
    .transform(splitList)
    .pipe(z.array(z.string().max(40, "Each item must be 40 characters or fewer")).max(max, `At most ${max} items`));

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => v || null);

const optionalYear = z.preprocess(
  (v) => (v === "" || v == null ? undefined : v),
  z.coerce
    .number()
    .int()
    .min(1950)
    .max(new Date().getFullYear() + 6)
    .optional(),
);

export const profileSchema = z.object({
  name: z.string().trim().min(2, "Enter your full name").max(100),
  timezone: z.string().refine(isValidTimeZone, "Unknown time zone"),
  headline: optionalText(120),
  bio: optionalText(1000),
  skills: list(20),
  targetRoles: list(10),
  targetCompanies: list(10),
  batchYear: optionalYear,
  department: optionalText(100),
  company: optionalText(100),
  jobTitle: optionalText(100),
  linkedinUrl: z
    .string()
    .trim()
    .max(300)
    .optional()
    .transform((v) => v || null)
    .pipe(
      z
        .string()
        .url("Enter a full URL")
        .regex(/^https:\/\/([a-z0-9-]+\.)?linkedin\.com\//i, "Must be a linkedin.com link")
        .nullable(),
    ),
});

export const resumeUploadSchema = z.object({
  filename: z.string().trim().min(1).max(200),
  size: z.coerce.number().int().positive("The file is empty").max(MAX_RESUME_BYTES, "Resume must be 5 MB or smaller"),
  contentType: z.literal("application/pdf", { errorMap: () => ({ message: "Only PDF files are allowed" }) }),
});
