import { expect, test } from "@playwright/test";
import { login, unique } from "./helpers";

const DOMAIN = process.env.E2E_DOMAIN ?? "college.edu";

test("anonymous visitors are sent to the login page", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login/);
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/login/);
});

test("a wrong code is rejected with a clear message", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email address").fill(`${unique("wrong")}@${DOMAIN}`);
  await page.getByRole("button", { name: "Send code" }).click();
  await page.getByLabel("6-digit code").fill("000000");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert")).toContainText("wrong or has expired");
});

test("a student can sign up, reach the dashboard, and cannot open admin pages", async ({ page }) => {
  await login(page, `${unique("student")}@${DOMAIN}`);
  await expect(page).toHaveURL(/\/onboarding/);
  await page.getByLabel("Full name").fill("Test Student");
  await page.getByRole("button", { name: "Create my account" }).click();
  await expect(page).toHaveURL(/\/profile/);

  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: /Hello, Test/ })).toBeVisible();

  // Enforced on the server, not just hidden in the UI.
  await page.goto("/admin/verifications");
  await expect(page).toHaveURL(/\/dashboard/);
  await page.goto("/availability");
  await expect(page).toHaveURL(/\/dashboard/);
});
