import type { ReferralStatus } from "@prisma/client";

/**
 * APPLIED -> RESUME_REVIEWED -> REFERRED -> INTERVIEWING -> HIRED | REJECTED
 * WITHDRAWN is allowed from any non-final state.
 *
 * Assumption to confirm: REJECTED is allowed from every non-final state (an alumnus can decline
 * at any stage). To restrict it to INTERVIEWING only, delete "REJECTED" from the first three rows.
 */
export const TRANSITIONS: Record<ReferralStatus, readonly ReferralStatus[]> = {
  APPLIED: ["RESUME_REVIEWED", "REJECTED", "WITHDRAWN"],
  RESUME_REVIEWED: ["REFERRED", "REJECTED", "WITHDRAWN"],
  REFERRED: ["INTERVIEWING", "REJECTED", "WITHDRAWN"],
  INTERVIEWING: ["HIRED", "REJECTED", "WITHDRAWN"],
  HIRED: [],
  REJECTED: [],
  WITHDRAWN: [],
};

export const FINAL_STATUSES: readonly ReferralStatus[] = ["HIRED", "REJECTED", "WITHDRAWN"];
export const ACTIVE_STATUSES: ReferralStatus[] = ["APPLIED", "RESUME_REVIEWED", "REFERRED", "INTERVIEWING"];

export function canTransition(from: ReferralStatus, to: ReferralStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

export function isFinal(status: ReferralStatus): boolean {
  return FINAL_STATUSES.includes(status);
}

/** Moves the alumnus can make (WITHDRAWN belongs to the student). */
export function alumniMoves(from: ReferralStatus): ReferralStatus[] {
  return TRANSITIONS[from].filter((s) => s !== "WITHDRAWN");
}

export const STATUS_LABEL: Record<ReferralStatus, string> = {
  APPLIED: "Applied",
  RESUME_REVIEWED: "Resume reviewed",
  REFERRED: "Referred",
  INTERVIEWING: "Interviewing",
  HIRED: "Hired",
  REJECTED: "Rejected",
  WITHDRAWN: "Withdrawn",
};
