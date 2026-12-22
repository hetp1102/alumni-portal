import { z } from "zod";

const id = z.string().min(1).max(64);

export const createJobSchema = z.object({
  title: z.string().trim().min(3, "At least 3 characters").max(120),
  company: z.string().trim().min(2, "Required").max(100),
  location: z.string().trim().min(2, "Required").max(100),
  description: z.string().trim().min(30, "Describe the role in at least 30 characters").max(5000),
});

export const applySchema = z.object({
  jobPostId: id,
  note: z
    .string()
    .trim()
    .max(500)
    .optional()
    .transform((v) => v || undefined),
});

export const reportSchema = z.object({
  targetType: z.enum(["JOB_POST", "USER"]),
  targetId: id,
  reason: z.string().trim().min(10, "Give a short reason (10+ characters)").max(500),
});

export const transitionSchema = z.object({
  applicationId: id,
  to: z.enum(["RESUME_REVIEWED", "REFERRED", "INTERVIEWING", "HIRED", "REJECTED", "WITHDRAWN"]),
  note: z
    .string()
    .trim()
    .max(500)
    .optional()
    .transform((v) => v || undefined),
});

export const reviewVerificationSchema = z
  .object({
    requestId: id,
    decision: z.enum(["approve", "reject"]),
    note: z
      .string()
      .trim()
      .max(500)
      .optional()
      .transform((v) => v || undefined),
  })
  .refine((v) => v.decision === "approve" || (v.note && v.note.length >= 5), {
    path: ["note"],
    message: "Add a short reason so the alumnus knows what to fix",
  });

export const resolveReportSchema = z.object({
  reportId: id,
  decision: z.enum(["resolve", "dismiss"]),
  note: z
    .string()
    .trim()
    .max(500)
    .optional()
    .transform((v) => v || undefined),
});
