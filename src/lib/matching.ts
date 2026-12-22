export type MatchProfile = {
  skills: string[];
  targetRoles?: string[];
  targetCompanies?: string[];
  batchYear?: number | null;
  company?: string | null;
  jobTitle?: string | null;
};

export type MatchResult = { score: number; reasons: string[] };

/** Weights add up to 100. Tweak here; the UI shows the reasons, so the score is never a black box. */
export const WEIGHTS = { skills: 35, company: 25, role: 20, batch: 10, availability: 10 } as const;

const norm = (s: string) => s.trim().toLowerCase();

export function scoreMatch(
  student: MatchProfile,
  alumnus: MatchProfile,
  openSlots: number,
): MatchResult {
  let score = 0;
  const reasons: string[] = [];

  // Shared skills: proportional to how many of the student's skills the alumnus has.
  const alumniSkills = new Map(alumnus.skills.map((s) => [norm(s), s]));
  const shared = student.skills.filter((s) => alumniSkills.has(norm(s)));
  if (shared.length > 0 && student.skills.length > 0) {
    score += WEIGHTS.skills * Math.min(1, shared.length / student.skills.length);
    reasons.push(`${shared.length} shared skill${shared.length > 1 ? "s" : ""}: ${shared.slice(0, 4).join(", ")}`);
  }

  // Target company.
  if (alumnus.company && (student.targetCompanies ?? []).some((c) => norm(c) === norm(alumnus.company!))) {
    score += WEIGHTS.company;
    reasons.push(`Works at ${alumnus.company}, one of your target companies`);
  }

  // Target role: either string contains the other ("backend engineer" vs "Senior Backend Engineer").
  const title = alumnus.jobTitle ? norm(alumnus.jobTitle) : "";
  const roleHit = title && (student.targetRoles ?? []).find((r) => {
    const t = norm(r);
    return t.length > 0 && (title.includes(t) || t.includes(title));
  });
  if (roleHit) {
    score += WEIGHTS.role;
    reasons.push(`${alumnus.jobTitle} matches your target role "${roleHit}"`);
  }

  // Batch: closer is better, linearly down to zero at 10 years apart.
  if (student.batchYear && alumnus.batchYear) {
    const gap = Math.abs(student.batchYear - alumnus.batchYear);
    if (gap <= 10) {
      score += WEIGHTS.batch * (1 - gap / 10);
      reasons.push(gap === 0 ? "Same batch as you" : `Batch of ${alumnus.batchYear}, ${gap} year${gap > 1 ? "s" : ""} from yours`);
    }
  }

  // Availability.
  if (openSlots > 0) {
    score += WEIGHTS.availability;
    reasons.push(`${openSlots} open slot${openSlots > 1 ? "s" : ""} in the next 30 days`);
  }

  return { score: Math.round(score), reasons };
}
