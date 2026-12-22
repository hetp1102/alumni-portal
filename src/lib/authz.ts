import { cache } from "react";
import { redirect } from "next/navigation";
import type { Role, User, UserStatus } from "@prisma/client";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";

export type AccessDecision = "ok" | "login" | "onboarding" | "pending" | "suspended" | "forbidden";

/** Pure decision function, unit tested. Every guard below goes through it. */
export function evaluateAccess(
  user: { role: Role; status: UserStatus } | null,
  allowedRoles?: readonly Role[],
): AccessDecision {
  if (!user) return "login";
  if (user.status === "SUSPENDED") return "suspended";
  if (user.status === "ONBOARDING") return "onboarding";
  if (user.status === "PENDING_VERIFICATION") return "pending";
  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(user.role)) return "forbidden";
  return "ok";
}

const REDIRECTS: Record<Exclude<AccessDecision, "ok">, string> = {
  login: "/login",
  onboarding: "/onboarding",
  pending: "/pending",
  suspended: "/suspended",
  forbidden: "/dashboard",
};

/** Always reads role and status from the database, never from the JWT, so changes apply immediately. */
export const getCurrentUser = cache(async (): Promise<User | null> => {
  const session = await auth();
  const id = session?.user?.id;
  if (!id) return null;
  return prisma.user.findFirst({ where: { id, deletedAt: null } });
});

/** For onboarding and status pages: signed in, but any status is fine. */
export async function requireSignedIn(): Promise<User> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/** The guard for every protected page, server action and route handler. */
export async function requireActive(...roles: Role[]): Promise<User> {
  const user = await getCurrentUser();
  const decision = evaluateAccess(user, roles);
  if (decision !== "ok") redirect(REDIRECTS[decision]);
  return user as User;
}
