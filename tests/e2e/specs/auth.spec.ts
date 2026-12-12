import { expect, test, type Page } from "@playwright/test";
import {
  enterEmailedCode,
  logOut,
  PASSWORD,
  signUp,
  startSignUp,
  typeCode,
  uniqueEmail,
} from "../support/accounts.js";
import { readEmailedCode } from "../support/mailpit.js";

const WRONG_CREDENTIALS = "Email or password is incorrect";
const NEW_PASSWORD = "a-brand-new-e2e-password";

async function logIn(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
}

test("sign-up: email, then the emailed code, then a password; log out and back in", async ({
  page,
  request,
}, testInfo) => {
  const email = uniqueEmail(testInfo);

  await signUp(page, request, email);
  await expect(page.getByRole("heading", { name: "Today" })).toBeVisible();
  // The name is in the header on wide screens and always in Settings, next to Log out.
  await page.getByRole("link", { name: "Settings" }).click();
  await expect(page.getByRole("main").getByText("E2E Tester")).toBeVisible();

  await logOut(page);
  await page.goto("/today");
  await expect(page).toHaveURL(/\/login$/);

  await logIn(page, email, PASSWORD);
  await expect(page).toHaveURL(/\/today$/);
});

test("a wrong code keeps the user on the code step", async ({ page, request }, testInfo) => {
  const email = uniqueEmail(testInfo);
  await startSignUp(page, email);
  const code = await readEmailedCode(request, email);

  await typeCode(page, code === "000000" ? "111111" : "000000");
  await page.getByRole("button", { name: "Continue" }).click();

  await expect(page.getByText(/incorrect or has expired/)).toBeVisible();
  await expect(page).toHaveURL(/\/register\/verify/);
});

test("an unfinished sign-up cannot log in, and starting again finishes it", async ({
  page,
  request,
}, testInfo) => {
  const email = uniqueEmail(testInfo);
  await startSignUp(page, email);

  await logIn(page, email, PASSWORD);
  await expect(page.getByRole("alert").filter({ hasText: WRONG_CREDENTIALS })).toBeVisible();

  await signUp(page, request, email);
});

test("forgot password: email, then the emailed code, then a new password", async ({
  page,
  request,
}, testInfo) => {
  const email = uniqueEmail(testInfo);
  await signUp(page, request, email);
  await logOut(page);

  await page.goto("/login");
  await page.getByRole("link", { name: "Forgot password?" }).click();
  // Wait for the new page: the login page has an Email field too.
  await expect(page.getByRole("heading", { name: "Forgot your password?" })).toBeVisible();
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send code" }).click();
  await expect(page).toHaveURL(/\/forgot-password\/verify\?email=/);
  await enterEmailedCode(page, request, email, 2);
  await expect(page).toHaveURL(/\/forgot-password\/new-password$/);
  await page.getByLabel("New password").fill(NEW_PASSWORD);
  await page.getByRole("button", { name: "Set new password" }).click();
  await expect(page).toHaveURL(/\/today$/);

  await logOut(page);
  await logIn(page, email, PASSWORD);
  await expect(page.getByRole("alert").filter({ hasText: WRONG_CREDENTIALS })).toBeVisible();
  await logIn(page, email, NEW_PASSWORD);
  await expect(page).toHaveURL(/\/today$/);
});

test("forgot password with an unknown email clears the field and offers sign-up", async ({
  page,
}, testInfo) => {
  const email = uniqueEmail(testInfo);
  await page.goto("/forgot-password");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send code" }).click();

  await expect(
    page.getByRole("alert").filter({ hasText: "We couldn't find an account" }),
  ).toBeVisible();
  await expect(page.getByLabel("Email")).toHaveValue("");
  await page.getByRole("link", { name: "create a new account" }).click();
  await expect(page).toHaveURL(/\/register\?email=/);
  await expect(page.getByLabel("Email")).toHaveValue(email);
});

test("the code step can go back to change the email", async ({ page }, testInfo) => {
  const email = uniqueEmail(testInfo);
  await startSignUp(page, email);

  await page.getByRole("link", { name: "Change email" }).click();

  await expect(page).toHaveURL(/\/register\?email=/);
  await expect(page.getByLabel("Email")).toHaveValue(email);
});

test("the web proxy passes the sign-in attempts left through to the browser", async ({
  request,
}) => {
  const response = await request.post("/v1/auth/login", {
    data: { email: "nobody@meridian.test", password: "not-a-real-password" },
  });

  expect(response.status()).toBe(401);
  // One policy per limit: this address's and this account's (ADR 0026).
  expect(response.headers().ratelimit).toMatch(
    /^"credentials"; r=\d+; t=\d+, "account"; r=\d+; t=\d+$/,
  );
});

test("a logged-out visitor is sent from Today to login", async ({ page }) => {
  await page.goto("/today");

  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
});

test("the session survives an expired access token", async ({
  page,
  context,
  request,
}, testInfo) => {
  await signUp(page, request, uniqueEmail(testInfo));

  // Simulate the 15-minute access token expiring: the browser drops it, the refresh cookie remains.
  await context.clearCookies({ name: "meridian_access" });
  await page.reload();

  await expect(page.getByRole("heading", { name: "Today", level: 1 })).toBeVisible();
  await expect(page).toHaveURL(/\/today$/);
});
