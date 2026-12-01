import { expect, type APIRequestContext, type Page } from "@playwright/test";
import { readEmailedCode } from "./mailpit.js";

export const PASSWORD = "an-e2e-password-long-enough";

/** A fresh account per test, so tests can run in parallel and repeatedly against one database. */
export function uniqueEmail(testInfo: { testId: string; project: { name: string } }): string {
  return `e2e-${testInfo.project.name}-${testInfo.testId}-${Date.now()}@meridian.test`;
}

/** Sign-up step 1: name and email. */
export async function startSignUp(page: Page, email: string) {
  await page.goto("/register");
  await page.getByLabel("Name").fill("E2E Tester");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page).toHaveURL(/\/register\/verify\?email=/);
}

/** Step 2 of either flow: type the code from Mailpit. */
export async function enterEmailedCode(
  page: Page,
  request: APIRequestContext,
  email: string,
  messageNumber = 1,
) {
  await typeCode(page, await readEmailedCode(request, email, messageNumber));
  await page.getByRole("button", { name: "Continue" }).click();
}

/** Types into the six code boxes like a person: click the first box, then type every digit. */
export async function typeCode(page: Page, code: string) {
  await page.getByLabel("Digit 1 of 6").click();
  await page.keyboard.type(code);
}

/** All three sign-up steps, ending on Today. */
export async function signUp(page: Page, request: APIRequestContext, email: string) {
  await startSignUp(page, email);
  await enterEmailedCode(page, request, email);
  await expect(page).toHaveURL(/\/register\/password$/);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/today$/);
}

/** Log out lives in Settings, reached from the gear icon (which closes Settings when it is open). */
export async function logOut(page: Page) {
  if (new URL(page.url()).pathname !== "/settings") {
    await page.getByRole("link", { name: "Settings" }).click();
  }
  await expect(page.getByRole("heading", { name: "Settings", level: 1 })).toBeVisible();
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL(/\/login$/);
}
