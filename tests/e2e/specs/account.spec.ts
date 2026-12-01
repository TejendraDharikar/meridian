import { expect, test, type Page } from "@playwright/test";
import { PASSWORD, signUp, typeCode, uniqueEmail } from "../support/accounts.js";
import { readEmailedCode } from "../support/mailpit.js";

const NEW_PASSWORD = "an-e2e-new-password-long-enough";

async function openSettings(page: Page) {
  await page.getByRole("link", { name: "Settings" }).click();
  await expect(page.getByRole("heading", { name: "Settings", level: 1 })).toBeVisible();
}

async function logIn(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
}

test("account: change password and email, then delete the account", async ({
  page,
  request,
}, testInfo) => {
  const email = uniqueEmail(testInfo);
  const newEmail = `new-${email}`;
  await signUp(page, request, email);
  await openSettings(page);

  // Password: other devices are logged out, this one stays in.
  await page.getByRole("button", { name: "Change password" }).click();
  const passwordForm = page.getByRole("form", { name: "Change password" });
  await passwordForm.getByLabel("Current password", { exact: true }).fill(PASSWORD);
  await passwordForm.getByLabel("New password", { exact: true }).fill(NEW_PASSWORD);
  await passwordForm.getByRole("button", { name: "Change password" }).click();
  await expect(page.getByText("Password changed. Other devices were logged out.")).toBeVisible();

  // Email: the code goes to the new address.
  await page.getByRole("button", { name: "Change email" }).click();
  const emailForm = page.getByRole("form", { name: "Change email" });
  await emailForm.getByLabel("New email").fill(newEmail);
  await emailForm.getByLabel("Current password", { exact: true }).fill(NEW_PASSWORD);
  await emailForm.getByRole("button", { name: "Send code" }).click();
  const confirmForm = page.getByRole("form", { name: "Confirm new email" });
  await expect(confirmForm).toContainText(newEmail);
  await typeCode(page, await readEmailedCode(request, newEmail));
  await confirmForm.getByRole("button", { name: "Confirm email" }).click();
  await expect(page.getByText(`Email changed to ${newEmail}.`)).toBeVisible();

  // The new email and password work.
  await page.getByRole("button", { name: "Log out" }).click();
  await logIn(page, newEmail, NEW_PASSWORD);
  await expect(page).toHaveURL(/\/today$/);

  // Delete: asks for the password, then signs out for good.
  await openSettings(page);
  await page.getByRole("button", { name: "Delete account" }).click();
  const deleteForm = page.getByRole("form", { name: "Delete account" });
  await deleteForm.getByLabel("Your password", { exact: true }).fill(NEW_PASSWORD);
  await deleteForm.getByRole("button", { name: "Delete my account" }).click();
  await expect(page).toHaveURL(/\/login\?deleted=1$/);
  await expect(page.getByText("Your account has been deleted.")).toBeVisible();

  await logIn(page, newEmail, NEW_PASSWORD);
  await expect(
    page.getByRole("alert").filter({ hasText: "Email or password is incorrect" }),
  ).toBeVisible();
});
