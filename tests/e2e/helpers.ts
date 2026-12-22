import { expect, type Page } from "@playwright/test";

/** Needs the dev server started with E2E_FIXED_OTP=424242 (playwright.config.ts does this). */
export async function login(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Email address").fill(email);
  await page.getByRole("button", { name: "Send code" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
  await page.getByLabel("6-digit code").fill("424242");
  await page.getByRole("button", { name: "Sign in" }).click();
}

export const unique = (prefix: string) => `${prefix}.${Date.now()}.${Math.floor(Math.random() * 1e6)}`;
