"use server";

import { revalidatePath } from "next/cache";
import { fail, formToObject, success, zodFail, type ActionState } from "@/lib/action";
import { requireActive } from "@/lib/authz";
import { ReferralError, transitionReferral } from "@/lib/services/referrals";
import { STATUS_LABEL } from "@/lib/referral-machine";
import { transitionSchema } from "@/lib/validation/jobs";

export async function transitionAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireActive("STUDENT", "ALUMNI");
  const parsed = transitionSchema.safeParse(formToObject(fd));
  if (!parsed.success) return zodFail(parsed.error);

  try {
    const { to } = await transitionReferral({ applicationId: parsed.data.applicationId, actorId: user.id, to: parsed.data.to, note: parsed.data.note });
    revalidatePath("/referrals");
    return success(`Marked as ${STATUS_LABEL[to].toLowerCase()}`);
  } catch (err) {
    if (err instanceof ReferralError) return fail(err.message);
    throw err;
  }
}
