import { expect, test } from "@playwright/test";
import { expectNoAccessibilityViolations } from "../support/accessibility.js";

test("errors: an unknown address shows a 404 page in the user's theme", async ({ page }) => {
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });

    const response = await page.goto("/no-such-page");

    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: "Page not found", level: 1 })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("data-theme", colorScheme);
    await expectNoAccessibilityViolations(page, `404 (${colorScheme})`);
  }

  await page.getByRole("link", { name: "Go to Today" }).click();
  // Signed out, so Today sends the visitor on to log in.
  await expect(page).toHaveURL(/\/login/);
});
