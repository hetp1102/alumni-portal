import { afterAll, describe, expect, it } from "vitest";
import { hasDb, useTestDatabase } from "./helpers";

describe.skipIf(!hasDb)("referral transitions", () => {
  const prisma = hasDb ? useTestDatabase() : (undefined as never);
  const tag = `ref-${Date.now()}`;

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: { startsWith: tag } } });
    await prisma.$disconnect();
  });

  async function setup() {
    const alumnus = await prisma.user.create({ data: { email: `${tag}-a${Math.random()}@test.edu`, role: "ALUMNI", status: "ACTIVE" } });
    const student = await prisma.user.create({ data: { email: `${tag}-s${Math.random()}@test.edu`, role: "STUDENT", status: "ACTIVE" } });
    const other = await prisma.user.create({ data: { email: `${tag}-o${Math.random()}@test.edu`, role: "ALUMNI", status: "ACTIVE" } });
    const job = await prisma.jobPost.create({ data: { alumniId: alumnus.id, title: "Engineer", company: "Acme", location: "Remote", description: "x".repeat(40) } });
    const app = await prisma.referralApplication.create({ data: { studentId: student.id, jobPostId: job.id, resumeSnapshotKey: "k", resumeSnapshotName: "r.pdf" } });
    return { alumnus, student, other, app };
  }

  it("walks the happy path, logs every event, and rejects invalid or unauthorised moves", async () => {
    const { transitionReferral, ReferralError } = await import("@/lib/services/referrals");
    const { alumnus, student, other, app } = await setup();
    const move = (actorId: string, to: Parameters<typeof transitionReferral>[0]["to"]) => transitionReferral({ applicationId: app.id, actorId, to });

    await expect(move(alumnus.id, "REFERRED")).rejects.toMatchObject({ code: "invalid_transition" });
    await expect(move(other.id, "RESUME_REVIEWED")).rejects.toMatchObject({ code: "forbidden" });
    await expect(move(student.id, "RESUME_REVIEWED")).rejects.toBeInstanceOf(ReferralError);

    await move(alumnus.id, "RESUME_REVIEWED");
    await move(alumnus.id, "REFERRED");
    await move(alumnus.id, "INTERVIEWING");
    await move(alumnus.id, "HIRED");
    await expect(move(student.id, "WITHDRAWN")).rejects.toMatchObject({ code: "invalid_transition" });

    const events = await prisma.referralEvent.findMany({ where: { applicationId: app.id }, orderBy: { createdAt: "asc" } });
    expect(events.map((e) => e.toStatus)).toEqual(["RESUME_REVIEWED", "REFERRED", "INTERVIEWING", "HIRED"]);
    expect((await prisma.referralApplication.findUniqueOrThrow({ where: { id: app.id } })).status).toBe("HIRED");
  });

  it("lets only the applicant withdraw, and only before a final state", async () => {
    const { transitionReferral } = await import("@/lib/services/referrals");
    const { alumnus, student, app } = await setup();
    await expect(transitionReferral({ applicationId: app.id, actorId: alumnus.id, to: "WITHDRAWN" })).rejects.toMatchObject({ code: "forbidden" });
    await transitionReferral({ applicationId: app.id, actorId: student.id, to: "WITHDRAWN" });
    await expect(transitionReferral({ applicationId: app.id, actorId: alumnus.id, to: "RESUME_REVIEWED" })).rejects.toMatchObject({ code: "invalid_transition" });
  });
});
