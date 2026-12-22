import { describe, expect, it } from "vitest";
import { onboardingSchema, verifyOtpSchema } from "@/lib/validation/auth";
import { profileSchema, resumeUploadSchema, splitList } from "@/lib/validation/profile";
import { reviewVerificationSchema } from "@/lib/validation/jobs";
import { createSlotSchema, feedbackSchema } from "@/lib/validation/booking";
import { MAX_RESUME_BYTES } from "@/lib/constants";

describe("validation", () => {
  it("normalises emails and requires a 6 digit code", () => {
    expect(verifyOtpSchema.parse({ email: " A@X.EDU ", code: "123456" }).email).toBe("a@x.edu");
    expect(verifyOtpSchema.safeParse({ email: "a@x.edu", code: "12345" }).success).toBe(false);
    expect(verifyOtpSchema.safeParse({ email: "a@x.edu", code: "12345a" }).success).toBe(false);
  });
  it("only accepts PDFs up to 5 MB", () => {
    const ok = { filename: "cv.pdf", size: MAX_RESUME_BYTES, contentType: "application/pdf" };
    expect(resumeUploadSchema.safeParse(ok).success).toBe(true);
    expect(resumeUploadSchema.safeParse({ ...ok, size: MAX_RESUME_BYTES + 1 }).success).toBe(false);
    expect(resumeUploadSchema.safeParse({ ...ok, contentType: "image/png" }).success).toBe(false);
    expect(resumeUploadSchema.safeParse({ ...ok, size: 0 }).success).toBe(false);
  });
  it("splits and de-duplicates comma lists", () => {
    expect(splitList(" React, react ,SQL,, ")).toEqual(["React", "SQL"]);
  });
  it("requires alumni details only for the alumni role", () => {
    const base = { name: "Asha Rao", timezone: "Asia/Kolkata" };
    expect(onboardingSchema.safeParse({ ...base, role: "STUDENT" }).success).toBe(true);
    expect(onboardingSchema.safeParse({ ...base, role: "ALUMNI" }).success).toBe(false);
    expect(onboardingSchema.safeParse({ ...base, role: "ALUMNI", batchYear: "2018", department: "CS", company: "Acme", jobTitle: "Engineer" }).success).toBe(true);
    expect(onboardingSchema.safeParse({ ...base, role: "ADMIN" }).success).toBe(false);
  });
  it("rejects non-LinkedIn profile links", () => {
    const base = { name: "Asha Rao", timezone: "UTC" };
    expect(profileSchema.safeParse({ ...base, linkedinUrl: "https://evil.example/x" }).success).toBe(false);
    expect(profileSchema.safeParse({ ...base, linkedinUrl: "https://www.linkedin.com/in/asha" }).success).toBe(true);
  });
  it("requires a reason when rejecting an alumnus", () => {
    expect(reviewVerificationSchema.safeParse({ requestId: "r1", decision: "reject" }).success).toBe(false);
    expect(reviewVerificationSchema.safeParse({ requestId: "r1", decision: "reject", note: "Batch year does not match" }).success).toBe(true);
    expect(reviewVerificationSchema.safeParse({ requestId: "r1", decision: "approve" }).success).toBe(true);
  });
  it("limits slot durations and feedback ratings", () => {
    expect(createSlotSchema.safeParse({ startsLocal: "2026-03-10T10:00", durationMin: "45" }).success).toBe(true);
    expect(createSlotSchema.safeParse({ startsLocal: "2026-03-10T10:00", durationMin: "50" }).success).toBe(false);
    const fb = { bookingId: "b", rating: "5", helpfulness: "4", preparedness: "3", wouldRecommend: "yes" };
    expect(feedbackSchema.safeParse(fb).success).toBe(true);
    expect(feedbackSchema.safeParse({ ...fb, rating: "6" }).success).toBe(false);
  });
});
