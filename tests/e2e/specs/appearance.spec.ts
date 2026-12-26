import { expect, test } from "@playwright/test";
import { signUp, uniqueEmail } from "../support/accounts.js";
import { addDemoData } from "../support/demo-data.js";
import { APP_SCREENS, openScreen } from "../support/navigation.js";

test("appearance: dark mode applies at once, survives a reload and covers every screen", async ({
  page,
  request,
}, testInfo) => {
  await signUp(page, request, uniqueEmail(testInfo));
  await addDemoData(page);

  await page.getByRole("link", { name: "Settings" }).click();
  // The visible label, as a person would: a click on it waits for the page to stop moving.
  await page.getByText("Dark", { exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

  // Set before any bundle runs, so a reload never flashes the light theme.
  await page.reload({ waitUntil: "commit" });
  await page.waitForFunction(() => document.documentElement.dataset.theme !== undefined);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.getByRole("radio", { name: "Dark" })).toBeChecked();

  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const screen of APP_SCREENS) {
    await openScreen(page, screen);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByText(/^Loading/)).toHaveCount(0);
    await page.screenshot({ path: testInfo.outputPath(`dark-${screen}.png`), fullPage: true });
  }

  await page.getByRole("link", { name: "Settings" }).click();
  await page.screenshot({ path: testInfo.outputPath("dark-Settings.png"), fullPage: true });
  await page.getByText("Light", { exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});

test("appearance: System follows the device setting", async ({ page, request }, testInfo) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await signUp(page, request, uniqueEmail(testInfo));
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

  await page.emulateMedia({ colorScheme: "light" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});

test("the gear opens Settings and, pressed again, returns to the same screen", async ({
  page,
  request,
}, testInfo) => {
  await signUp(page, request, uniqueEmail(testInfo));
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Money" }).click();
  await page.getByRole("button", { name: "Previous month" }).click();
  await expect(page).toHaveURL(/\/money\?month=/);
  const monthUrl = page.url();

  await page.getByRole("link", { name: "Settings" }).click();
  await expect(page.getByRole("heading", { name: "Settings", level: 1 })).toBeVisible();
  await page.getByRole("button", { name: "Close settings" }).click();

  await expect(page).toHaveURL(monthUrl);
});
