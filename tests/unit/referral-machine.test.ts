import { describe, expect, it } from "vitest";
import { ACTIVE_STATUSES, FINAL_STATUSES, TRANSITIONS, alumniMoves, canTransition } from "@/lib/referral-machine";

const ALL = Object.keys(TRANSITIONS) as (keyof typeof TRANSITIONS)[];

describe("referral state machine", () => {
  it("allows the happy path in order", () => {
    expect(canTransition("APPLIED", "RESUME_REVIEWED")).toBe(true);
    expect(canTransition("RESUME_REVIEWED", "REFERRED")).toBe(true);
    expect(canTransition("REFERRED", "INTERVIEWING")).toBe(true);
    expect(canTransition("INTERVIEWING", "HIRED")).toBe(true);
    expect(canTransition("INTERVIEWING", "REJECTED")).toBe(true);
  });
  it("rejects skipping steps and going backwards", () => {
    expect(canTransition("APPLIED", "REFERRED")).toBe(false);
    expect(canTransition("APPLIED", "HIRED")).toBe(false);
    expect(canTransition("REFERRED", "RESUME_REVIEWED")).toBe(false);
    expect(canTransition("INTERVIEWING", "APPLIED")).toBe(false);
  });
  it("final states have no exits", () => {
    for (const f of FINAL_STATUSES) for (const to of ALL) expect(canTransition(f, to)).toBe(false);
  });
  it("WITHDRAWN is allowed from every non-final state only", () => {
    for (const s of ALL) expect(canTransition(s, "WITHDRAWN")).toBe(!FINAL_STATUSES.includes(s));
  });
  it("never transitions to itself", () => {
    for (const s of ALL) expect(canTransition(s, s)).toBe(false);
  });
  it("active statuses are exactly the non-final ones", () => {
    expect([...ACTIVE_STATUSES].sort()).toEqual(ALL.filter((s) => !FINAL_STATUSES.includes(s)).sort());
  });
  it("alumni moves exclude withdrawal", () => {
    expect(alumniMoves("APPLIED")).not.toContain("WITHDRAWN");
    expect(alumniMoves("HIRED")).toEqual([]);
  });
});
