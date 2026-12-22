import { describe, expect, it } from "vitest";
import type { Role, UserStatus } from "@prisma/client";
import { evaluateAccess } from "@/lib/authz";

const u = (role: Role, status: UserStatus) => ({ role, status });

describe("evaluateAccess", () => {
  it("sends anonymous users to login", () => expect(evaluateAccess(null, ["STUDENT"])).toBe("login"));
  it("blocks suspended users everywhere", () => {
    for (const role of ["STUDENT", "ALUMNI", "ADMIN"] as const) expect(evaluateAccess(u(role, "SUSPENDED"))).toBe("suspended");
  });
  it("sends unfinished accounts to onboarding", () => expect(evaluateAccess(u("STUDENT", "ONBOARDING"))).toBe("onboarding"));
  it("keeps unapproved alumni out of every protected area", () => {
    expect(evaluateAccess(u("ALUMNI", "PENDING_VERIFICATION"), ["ALUMNI"])).toBe("pending");
    expect(evaluateAccess(u("ALUMNI", "PENDING_VERIFICATION"))).toBe("pending");
  });
  it("enforces the role matrix for active users", () => {
    const matrix: Record<Role, Record<Role, boolean>> = {
      STUDENT: { STUDENT: true, ALUMNI: false, ADMIN: false },
      ALUMNI: { STUDENT: false, ALUMNI: true, ADMIN: false },
      ADMIN: { STUDENT: false, ALUMNI: false, ADMIN: true },
    };
    for (const actual of Object.keys(matrix) as Role[])
      for (const required of Object.keys(matrix[actual]) as Role[])
        expect(evaluateAccess(u(actual, "ACTIVE"), [required])).toBe(matrix[actual][required] ? "ok" : "forbidden");
  });
  it("allows any active role when no roles are required", () => expect(evaluateAccess(u("STUDENT", "ACTIVE"))).toBe("ok"));
});
