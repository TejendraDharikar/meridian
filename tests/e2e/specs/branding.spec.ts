import { expect, test } from "@playwright/test";
import { signUp, uniqueEmail } from "../support/accounts.js";

test("branding: the favicon is the logo mark and both headers show it", async ({
  page,
  request,
}, testInfo) => {
  await page.goto("/login");
  const iconHref = await page.locator('link[rel="icon"]').first().getAttribute("href");
  expect(iconHref).toContain("/icon.svg");
  const icon = await request.get(iconHref ?? "");
  expect(icon.ok()).toBe(true);
  expect(icon.headers()["content-type"]).toContain("image/svg+xml");

  // Production emails link this file, because Brevo cannot embed images.
  const emailLogo = await request.get("/brand/meridian-mark.png");
  expect(emailLogo.ok()).toBe(true);
  expect(emailLogo.headers()["content-type"]).toBe("image/png");

  // The name stays real text, so the logo next to it is decorative.
  await expect(page.getByText("Meridian", { exact: true })).toBeVisible();
  await expect(page.locator("main > p svg[aria-hidden='true']")).toBeVisible();

  await signUp(page, request, uniqueEmail(testInfo));
  const header = page.locator("header");
  await expect(header.getByText("Meridian", { exact: true })).toBeVisible();
  // The logo sits next to the name; the gear icon in the header is a separate decorative svg.
  await expect(
    header.getByText("Meridian", { exact: true }).locator("svg[aria-hidden='true']"),
  ).toBeVisible();

  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    await expect(page.locator("html")).toHaveAttribute("data-theme", colorScheme);
    await header.screenshot({ path: testInfo.outputPath(`header-${colorScheme}.png`) });
  }
});
