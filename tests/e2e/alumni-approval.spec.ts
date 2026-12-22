import { expect, test } from "@playwright/test";
import { login, unique } from "./helpers";

const DOMAIN = process.env.E2E_DOMAIN ?? "college.edu";
const ADMIN = process.env.E2E_ADMIN_EMAIL ?? `admin@${DOMAIN}`; // must be listed in ADMIN_EMAILS

test("alumnus is blocked until an admin approves, then gains access", async ({ browser }) => {
  const alumniEmail = `${unique("alumnus")}@${DOMAIN}`;

  // 1. Alumnus applies.
  const alumniCtx = await browser.newContext();
  const alumni = await alumniCtx.newPage();
  await login(alumni, alumniEmail);
  await alumni.getByLabel("Full name").fill("Approval Test");
  await alumni.getByLabel("Alumnus").check();
  await alumni.getByLabel("Batch (graduation year)").fill("2018");
  await alumni.getByLabel("Department").fill("Computer Science");
  await alumni.getByLabel("Current company").fill("Acme");
  await alumni.getByLabel("Current role").fill("Engineer");
  await alumni.getByRole("button", { name: "Submit for approval" }).click();
  await expect(alumni.getByRole("heading", { name: "Waiting for admin approval" })).toBeVisible();

  // 2. Still blocked from every protected page.
  await alumni.goto("/availability");
  await expect(alumni).toHaveURL(/\/pending/);

  // 3. Admin approves.
  const adminCtx = await browser.newContext();
  const admin = await adminCtx.newPage();
  await login(admin, ADMIN);
  await admin.goto("/admin/verifications");
  const card = admin.locator("li", { hasText: alumniEmail });
  await card.getByRole("button", { name: "Approve" }).click();
  await expect(card.getByRole("status")).toContainText("Approved");

  // 4. Alumnus now has access.
  await alumni.goto("/availability");
  await expect(alumni.getByRole("heading", { name: "Availability" })).toBeVisible();
});

test("a rejected alumnus sees the reviewer's note", async ({ browser }) => {
  const email = `${unique("rejected")}@${DOMAIN}`;
  const aCtx = await browser.newContext();
  const a = await aCtx.newPage();
  await login(a, email);
  await a.getByLabel("Full name").fill("Rejected Test");
  await a.getByLabel("Alumnus").check();
  await a.getByLabel("Batch (graduation year)").fill("2017");
  await a.getByLabel("Department").fill("Electronics");
  await a.getByLabel("Current company").fill("Acme");
  await a.getByLabel("Current role").fill("Engineer");
  await a.getByRole("button", { name: "Submit for approval" }).click();

  const adminCtx = await browser.newContext();
  const admin = await adminCtx.newPage();
  await login(admin, ADMIN);
  await admin.goto("/admin/verifications");
  const card = admin.locator("li", { hasText: email });
  await card.getByLabel("Reason for rejection").fill("Batch year does not match records");
  await card.getByRole("button", { name: "Reject" }).click();
  await expect(card.getByRole("status")).toContainText("Rejected");

  await a.goto("/pending");
  await expect(a.getByText("Batch year does not match records")).toBeVisible();
});
