/**
 * Demo data: `npm run db:seed`. Wipes all tables first, so it refuses to run in production.
 * Demo resumes point at a placeholder object, so "View resume" links only work once a real PDF
 * exists at that key in your bucket (or after you upload your own and apply again).
 */
import { PrismaClient, type ReferralStatus } from "@prisma/client";

const prisma = new PrismaClient();
const DOMAIN = (process.env.ALUMNI_EMAIL_DOMAINS ?? "college.edu").split(",")[0]!.trim() || "college.edu";
const ADMIN = (process.env.ADMIN_EMAILS ?? "admin@college.edu").split(",")[0]!.trim() || "admin@college.edu";
const TZ = "Asia/Kolkata";
const DAY = 86_400_000;

const alumni = [
  { name: "Priya Sharma", company: "Google", jobTitle: "Senior Software Engineer", batchYear: 2016, department: "Computer Science", skills: ["Java", "System design", "Distributed systems", "SQL"], headline: "Backend engineer. Happy to run system design mocks." },
  { name: "Rohan Mehta", company: "Razorpay", jobTitle: "Backend Engineer", batchYear: 2020, department: "Information Technology", skills: ["Node.js", "TypeScript", "PostgreSQL", "AWS"], headline: "Payments infrastructure, ex-intern turned full-timer." },
  { name: "Ananya Iyer", company: "Microsoft", jobTitle: "Data Scientist", batchYear: 2018, department: "Computer Science", skills: ["Python", "Machine learning", "SQL", "Statistics"], headline: "Applied ML. I review portfolios and case-study answers." },
  { name: "Vikram Patel", company: "Flipkart", jobTitle: "Engineering Manager", batchYear: 2012, department: "Electronics", skills: ["Leadership", "System design", "Java", "Hiring"], headline: "I have interviewed 400+ candidates. Ask me what actually matters." },
  { name: "Neha Gupta", company: "Atlassian", jobTitle: "Frontend Engineer", batchYear: 2021, department: "Computer Science", skills: ["React", "TypeScript", "Accessibility", "CSS"], headline: "Frontend and design systems." },
  { name: "Arjun Reddy", company: "Amazon", jobTitle: "SDE II", batchYear: 2019, department: "Computer Science", skills: ["Data structures", "Algorithms", "Java", "AWS"], headline: "DSA-heavy mock interviews, Amazon leadership principles." },
];

const students = [
  { name: "Aarav Singh", skills: ["Java", "SQL", "Data structures"], targetRoles: ["Backend Engineer", "Software Engineer"], targetCompanies: ["Google", "Razorpay"], batchYear: 2026 },
  { name: "Diya Nair", skills: ["React", "TypeScript", "CSS"], targetRoles: ["Frontend Engineer"], targetCompanies: ["Atlassian"], batchYear: 2026 },
  { name: "Kabir Khan", skills: ["Python", "Machine learning", "Statistics"], targetRoles: ["Data Scientist"], targetCompanies: ["Microsoft"], batchYear: 2027 },
  { name: "Meera Joshi", skills: ["Node.js", "PostgreSQL", "AWS"], targetRoles: ["Backend Engineer"], targetCompanies: ["Razorpay", "Flipkart"], batchYear: 2025 },
  { name: "Ishaan Verma", skills: ["Java", "Algorithms"], targetRoles: ["SDE"], targetCompanies: ["Amazon"], batchYear: 2026 },
];

const slug = (n: string) => n.toLowerCase().replace(/[^a-z]+/g, ".");

async function main() {
  if (process.env.NODE_ENV === "production") throw new Error("Refusing to seed a production database.");

  for (const t of ["referral_events", "referral_applications", "job_posts", "session_feedback", "bookings", "availability_slots", "reports", "notifications", "verification_requests", "profiles", "otp_codes", "rate_limits", "users"]) {
    await prisma.$executeRawUnsafe(`TRUNCATE TABLE "${t}" CASCADE`);
  }

  const admin = await prisma.user.create({ data: { email: ADMIN, name: "Portal Admin", role: "ADMIN", status: "ACTIVE", timezone: TZ, emailVerifiedAt: new Date() } });

  const alumniUsers = [];
  for (const a of alumni) {
    const email = `${slug(a.name)}@${DOMAIN}`;
    const user = await prisma.user.create({
      data: {
        email, name: a.name, role: "ALUMNI", status: "ACTIVE", timezone: TZ, emailVerifiedAt: new Date(),
        profile: { create: { headline: a.headline, bio: `${a.jobTitle} at ${a.company}. Batch of ${a.batchYear}.`, skills: a.skills, company: a.company, jobTitle: a.jobTitle, batchYear: a.batchYear, department: a.department } },
        verificationRequests: { create: { batchYear: a.batchYear, department: a.department, company: a.company, jobTitle: a.jobTitle, status: "APPROVED", reviewedBy: admin.id, reviewedAt: new Date(), reviewNote: "Verified against the alumni register." } },
      },
    });
    alumniUsers.push(user);
  }

  // One alumnus waiting for approval, so the admin queue is not empty.
  await prisma.user.create({
    data: {
      email: `sanjay.rao@${DOMAIN}`, name: "Sanjay Rao", role: "ALUMNI", status: "PENDING_VERIFICATION", timezone: TZ, emailVerifiedAt: new Date(),
      profile: { create: { company: "Swiggy", jobTitle: "Product Analyst", batchYear: 2022, department: "Mechanical" } },
      verificationRequests: { create: { batchYear: 2022, department: "Mechanical", company: "Swiggy", jobTitle: "Product Analyst" } },
    },
  });

  const studentUsers = [];
  for (const s of students) {
    studentUsers.push(
      await prisma.user.create({
        data: {
          email: `${slug(s.name)}@${DOMAIN}`, name: s.name, role: "STUDENT", status: "ACTIVE", timezone: TZ, emailVerifiedAt: new Date(),
          profile: { create: { skills: s.skills, targetRoles: s.targetRoles, targetCompanies: s.targetCompanies, batchYear: s.batchYear, department: "Computer Science", headline: `Final-year student, aiming for ${s.targetRoles[0]}`, resumeKey: "seed/demo-resume.pdf", resumeName: `${s.name.split(" ")[0]}_Resume.pdf`, resumeUploadedAt: new Date() } },
        },
      }),
    );
  }

  // Availability: five upcoming 45-minute slots for the first four alumni (11:00 IST on consecutive days).
  const base = new Date();
  base.setUTCHours(5, 30, 0, 0);
  const slots: { id: string; alumniId: string; startsAt: Date }[] = [];
  for (const [i, a] of alumniUsers.slice(0, 4).entries()) {
    for (let d = 1; d <= 5; d++) {
      const startsAt = new Date(base.getTime() + (d + i) * DAY);
      slots.push(await prisma.availabilitySlot.create({ data: { alumniId: a.id, startsAt, endsAt: new Date(startsAt.getTime() + 45 * 60_000) } }));
    }
  }

  // A completed session with feedback, and an upcoming booking.
  const pastStart = new Date(base.getTime() - 6 * DAY);
  const pastSlot = await prisma.availabilitySlot.create({ data: { alumniId: alumniUsers[0]!.id, startsAt: pastStart, endsAt: new Date(pastStart.getTime() + 45 * 60_000) } });
  const pastBooking = await prisma.booking.create({ data: { slotId: pastSlot.id, studentId: studentUsers[0]!.id, topic: "System design basics" } });
  await prisma.sessionFeedback.create({ data: { bookingId: pastBooking.id, studentId: studentUsers[0]!.id, rating: 5, helpfulness: 5, preparedness: 4, wouldRecommend: true, comments: "Clear structure and honest feedback on my design answer." } });
  await prisma.booking.create({ data: { slotId: slots[0]!.id, studentId: studentUsers[1]!.id, topic: "Frontend interview prep" } });

  const jobs = await Promise.all(
    [
      [0, "Software Engineer, Cloud", "Google", "Bengaluru", "Join the cloud infrastructure team to build and operate large-scale distributed services. We look for strong fundamentals in data structures, systems and communication."],
      [1, "Backend Engineer", "Razorpay", "Bengaluru", "Work on payment routing services in Node.js and TypeScript with PostgreSQL. You will own features end to end, from design to on-call."],
      [2, "Data Scientist, Ads Quality", "Microsoft", "Hyderabad", "Build ranking and measurement models for ads quality. Python, statistics and experiment design are essential."],
      [3, "SDE-1, Supply Chain", "Flipkart", "Bengaluru", "Build services that move millions of parcels a day. Java, strong problem solving and ownership are what we hire for."],
      [4, "Frontend Engineer", "Atlassian", "Remote (India)", "Build accessible, high-performance interfaces in React and TypeScript as part of our design system team."],
      [5, "SDE Intern to Full-time", "Amazon", "Chennai", "A conversion track for final-year students. Expect two coding rounds and a leadership principles round."],
    ].map(([i, title, company, location, description]) => prisma.jobPost.create({ data: { alumniId: alumniUsers[i as number]!.id, title: title as string, company: company as string, location: location as string, description: description as string } })),
  );

  const apply = async (studentIdx: number, jobIdx: number, path: ReferralStatus[], note?: string) => {
    const student = studentUsers[studentIdx]!;
    const job = jobs[jobIdx]!;
    const app = await prisma.referralApplication.create({
      data: { studentId: student.id, jobPostId: job.id, status: path[path.length - 1]!, note, resumeSnapshotKey: "seed/demo-resume.pdf", resumeSnapshotName: "Resume.pdf" },
    });
    let from: ReferralStatus | null = null;
    for (const [n, to] of path.entries()) {
      const actorId = to === "WITHDRAWN" || to === "APPLIED" ? student.id : job.alumniId;
      await prisma.referralEvent.create({ data: { applicationId: app.id, actorId, fromStatus: from, toStatus: to, createdAt: new Date(Date.now() - (path.length - n) * 3_600_000) } });
      from = to;
    }
  };
  await apply(0, 0, ["APPLIED", "RESUME_REVIEWED", "REFERRED"], "Met Priya in the mock interview, would love a referral.");
  await apply(3, 1, ["APPLIED"], "I have two backend internships using Node and Postgres.");
  await apply(2, 2, ["APPLIED", "RESUME_REVIEWED", "REFERRED", "INTERVIEWING", "HIRED"]);
  await apply(1, 4, ["APPLIED", "REJECTED"]);
  await apply(4, 5, ["APPLIED", "WITHDRAWN"]);

  await prisma.report.create({ data: { reporterId: studentUsers[4]!.id, targetType: "JOB_POST", targetId: jobs[3]!.id, reason: "The description does not say whether this role is on-site or remote." } });
  await prisma.notification.createMany({
    data: [
      { userId: alumniUsers[0]!.id, type: "REFERRAL_APPLIED", title: "New referral request", body: "A student applied for \"Software Engineer, Cloud\" at Google.", href: "/referrals" },
      { userId: studentUsers[0]!.id, type: "REFERRAL_UPDATED", title: "Referral update: Referred", body: "\"Software Engineer, Cloud\" at Google", href: "/referrals" },
      { userId: admin.id, type: "VERIFICATION_REQUESTED", title: "New alumni verification request", body: "Sanjay Rao (Swiggy, batch 2022)", href: "/admin/verifications" },
    ],
  });

  console.info(`Seeded. Sign in with OTP as: ${ADMIN} (admin), ${alumniUsers[0]!.email} (alumni), ${studentUsers[0]!.email} (student).`);
  console.info("Make sure ADMIN_EMAILS and ALUMNI_EMAIL_DOMAINS include those addresses/domains. In dev the OTP is printed in the server console.");
}

main().finally(() => prisma.$disconnect());
