import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hasDb, useTestDatabase } from "./helpers";

// Needs a migrated Postgres: TEST_DATABASE_URL=... npm test
describe.skipIf(!hasDb)("booking concurrency", () => {
  const prisma = hasDb ? useTestDatabase() : (undefined as never);
  const tag = `conc-${Date.now()}`;

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: { startsWith: tag } } });
    await prisma.$disconnect();
  });
  beforeAll(() => undefined);

  it("100 concurrent bookings on one slot: exactly one succeeds", async () => {
    const { bookSlot } = await import("@/lib/services/bookings");
    const { prisma: appPrisma } = await import("@/lib/db");

    const alumnus = await prisma.user.create({ data: { email: `${tag}-alumnus@test.edu`, role: "ALUMNI", status: "ACTIVE" } });
    const startsAt = new Date(Date.now() + 2 * 86_400_000);
    const slot = await prisma.availabilitySlot.create({ data: { alumniId: alumnus.id, startsAt, endsAt: new Date(startsAt.getTime() + 45 * 60_000) } });
    await prisma.user.createMany({ data: Array.from({ length: 100 }, (_, i) => ({ email: `${tag}-s${i}@test.edu`, role: "STUDENT" as const, status: "ACTIVE" as const })) });
    const students = await prisma.user.findMany({ where: { email: { startsWith: `${tag}-s` } } });
    expect(students).toHaveLength(100);

    const results = await Promise.all(students.map((s) => bookSlot(s.id, slot.id)));

    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.filter((r) => !r.ok && r.reason === "taken")).toHaveLength(99);
    expect(await prisma.booking.count({ where: { slotId: slot.id } })).toBe(1);
    await appPrisma.$disconnect();
  });

  it("the unique constraint alone also blocks a second booking", async () => {
    const alumnus = await prisma.user.create({ data: { email: `${tag}-a2@test.edu`, role: "ALUMNI", status: "ACTIVE" } });
    const [s1, s2] = await Promise.all(["x", "y"].map((n) => prisma.user.create({ data: { email: `${tag}-u${n}@test.edu`, role: "STUDENT", status: "ACTIVE" } })));
    const startsAt = new Date(Date.now() + 3 * 86_400_000);
    const slot = await prisma.availabilitySlot.create({ data: { alumniId: alumnus.id, startsAt, endsAt: new Date(startsAt.getTime() + 3_600_000) } });
    await prisma.booking.create({ data: { slotId: slot.id, studentId: s1!.id } });
    await expect(prisma.booking.create({ data: { slotId: slot.id, studentId: s2!.id } })).rejects.toMatchObject({ code: "P2002" });
  });
});
