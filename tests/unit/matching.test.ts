import { describe, expect, it } from "vitest";
import { WEIGHTS, scoreMatch } from "@/lib/matching";

const alumnus = { skills: ["React", "TypeScript", "CSS"], company: "Atlassian", jobTitle: "Senior Frontend Engineer", batchYear: 2020 };

describe("scoreMatch", () => {
  it("weights add up to 100", () => {
    expect(Object.values(WEIGHTS).reduce((a, b) => a + b, 0)).toBe(100);
  });
  it("gives a perfect score with reasons for a perfect fit", () => {
    const r = scoreMatch({ skills: ["react", "typescript"], targetRoles: ["Frontend Engineer"], targetCompanies: ["atlassian"], batchYear: 2020 }, alumnus, 3);
    expect(r.score).toBe(100);
    expect(r.reasons).toHaveLength(5);
  });
  it("scores zero with no reasons when nothing overlaps", () => {
    const r = scoreMatch({ skills: ["Go"], targetRoles: ["Chef"], targetCompanies: ["Nowhere"], batchYear: 2000 }, alumnus, 0);
    expect(r).toEqual({ score: 0, reasons: [] });
  });
  it("scales skills by share of the student's skills", () => {
    const half = scoreMatch({ skills: ["React", "Go"] }, alumnus, 0);
    expect(half.score).toBe(Math.round(WEIGHTS.skills / 2));
  });
  it("matches skills case-insensitively and ignores duplicates in output", () => {
    const r = scoreMatch({ skills: ["REACT"] }, alumnus, 0);
    expect(r.reasons[0]).toContain("1 shared skill");
  });
  it("reduces batch points with distance and drops them beyond ten years", () => {
    const near = scoreMatch({ skills: [], batchYear: 2021 }, alumnus, 0).score;
    const far = scoreMatch({ skills: [], batchYear: 2025 }, alumnus, 0).score;
    expect(near).toBeGreaterThan(far);
    expect(scoreMatch({ skills: [], batchYear: 2035 }, alumnus, 0).score).toBe(0);
  });
  it("copes with a completely empty student profile", () => {
    expect(scoreMatch({ skills: [] }, alumnus, 2)).toEqual({ score: WEIGHTS.availability, reasons: ["2 open slots in the next 30 days"] });
  });
});
