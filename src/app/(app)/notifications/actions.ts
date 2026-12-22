"use server";

import { revalidatePath } from "next/cache";
import { success, type ActionState } from "@/lib/action";
import { prisma } from "@/lib/db";
import { requireActive } from "@/lib/authz";

export async function markAllReadAction(): Promise<ActionState> {
  const user = await requireActive();
  await prisma.notification.updateMany({ where: { userId: user.id, readAt: null }, data: { readAt: new Date() } });
  revalidatePath("/notifications");
  revalidatePath("/", "layout");
  return success("All caught up");
}
