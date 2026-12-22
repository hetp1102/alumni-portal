"use server";

import { revalidatePath } from "next/cache";
import { fail, formToObject, success, zodFail, type ActionState } from "@/lib/action";
import { prisma } from "@/lib/db";
import { requireActive } from "@/lib/authz";
import { profileSchema, resumeUploadSchema } from "@/lib/validation/profile";
import { deleteObject, signResumeUpload, storageConfigured, verifyUploadedPdf } from "@/lib/storage";

export async function updateProfileAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireActive("STUDENT", "ALUMNI");
  const parsed = profileSchema.safeParse(formToObject(fd));
  if (!parsed.success) return zodFail(parsed.error);
  const { name, timezone, ...profile } = parsed.data;

  if (user.role === "ALUMNI" && (!profile.company || !profile.jobTitle || !profile.batchYear)) {
    return fail("Alumni profiles need a company, role and batch year.", {
      company: profile.company ? undefined : ["Required"],
      jobTitle: profile.jobTitle ? undefined : ["Required"],
      batchYear: profile.batchYear ? undefined : ["Required"],
    });
  }

  await prisma.$transaction([
    prisma.user.update({ where: { id: user.id }, data: { name, timezone } }),
    prisma.profile.upsert({ where: { userId: user.id }, create: { userId: user.id, ...profile }, update: profile }),
  ]);
  revalidatePath("/profile");
  return success("Profile saved");
}

export type UploadTicket = { ok: true; key: string; url: string } | { ok: false; error: string };

/** Step 1: validate the declared file and hand out a 5-minute signed PUT URL. */
export async function requestResumeUploadAction(input: { filename: string; size: number; contentType: string }): Promise<UploadTicket> {
  const user = await requireActive("STUDENT", "ALUMNI");
  if (!storageConfigured()) return { ok: false, error: "File storage is not configured on this server yet." };
  const parsed = resumeUploadSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid file" };
  const ticket = await signResumeUpload(user.id);
  return { ok: true, ...ticket };
}

/** Step 2: after the browser has uploaded, verify the real bytes before accepting the file. */
export async function confirmResumeAction(input: { key: string; filename: string }): Promise<{ ok: boolean; error?: string }> {
  const user = await requireActive("STUDENT", "ALUMNI");
  // The key must live under this user's own prefix, otherwise someone could claim another user's file.
  if (!input.key.startsWith(`resumes/${user.id}/`) || !input.key.endsWith(".pdf")) return { ok: false, error: "Invalid upload." };

  const check = await verifyUploadedPdf(input.key);
  if (!check.ok) return { ok: false, error: check.reason };

  const existing = await prisma.profile.findUnique({ where: { userId: user.id } });
  await prisma.profile.upsert({
    where: { userId: user.id },
    create: { userId: user.id, resumeKey: input.key, resumeName: input.filename.slice(0, 200), resumeUploadedAt: new Date() },
    update: { resumeKey: input.key, resumeName: input.filename.slice(0, 200), resumeUploadedAt: new Date() },
  });
  // Applications keep their own snapshot copies, so the previous file can go.
  if (existing?.resumeKey && existing.resumeKey !== input.key) await deleteObject(existing.resumeKey).catch(() => undefined);
  revalidatePath("/profile");
  return { ok: true };
}
