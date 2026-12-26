import { expect, test } from "@playwright/test";
import { signUp, uniqueEmail } from "../support/accounts.js";
import { expectNoAccessibilityViolations } from "../support/accessibility.js";
import { openScreen } from "../support/navigation.js";

const SMALLEST_PHONE = { width: 320, height: 700 };

test("body: fill in the details, log a weight and a waist, and see the numbers", async ({
  page,
  request,
}, testInfo) => {
  // The finished page is photographed and scanned, so nothing may be half faded in.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await signUp(page, request, uniqueEmail(testInfo));
  await openScreen(page, "Gym");
  await page.getByText("Body", { exact: true }).click();

  const numbers = page.getByRole("region", { name: "Your numbers" });
  await expect(numbers).toContainText("Add your weight, height, birth date");
  await page.getByRole("button", { name: "Start tracking weight" }).click();
  await page.getByRole("spinbutton", { name: "Today's Weight" }).fill("80");
  await page.getByRole("form", { name: "Log today's Weight" }).getByRole("button").click();
  await expect(page.getByRole("region", { name: "Your weight" })).toContainText("80 kg");

  const details = page.getByRole("form", { name: "Your details" });
  await details.getByLabel("Height (cm)").fill("175");
  await details.getByLabel("Birth date").fill("1990-05-10");
  await details.getByLabel(/^Sex/).selectOption({ label: "Male" });
  await details.getByLabel("Activity in a normal week").selectOption({ index: 3 });
  await details.getByLabel("Goal weight (kg)").fill("75");
  await details.getByRole("button", { name: "Save details" }).click();
  await expect(numbers).toContainText("26.1");
  await expect(numbers).toContainText("To lose weight slowly");

  await page.getByRole("button", { name: "Add waist" }).click();
  await page.getByRole("spinbutton", { name: "Today's Waist" }).fill("85");
  await page.getByRole("form", { name: "Log today's Waist" }).getByRole("button").click();
  await expect(numbers).toContainText("0.49");

  // The same weight is on the Metrics screen, and a reload keeps the details.
  await openScreen(page, "Metrics");
  await expect(page.getByRole("article", { name: "Weight" })).toContainText("80 kg");
  await openScreen(page, "Gym");
  await page.reload();
  await page.getByText("Body", { exact: true }).click();
  await expect(page.getByText("10 May 1990")).toBeVisible();

  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    await page.screenshot({ path: testInfo.outputPath(`body-${colorScheme}.png`), fullPage: true });
    await expectNoAccessibilityViolations(page, `Body (${colorScheme})`);
  }
  await page.setViewportSize(SMALLEST_PHONE);
  const pageWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(pageWidth).toBeLessThanOrEqual(SMALLEST_PHONE.width);
});
