import { expect, test } from "@playwright/test";
import { signUp, uniqueEmail } from "../support/accounts.js";
import { addDemoData } from "../support/demo-data.js";
import { openScreen } from "../support/navigation.js";

test("insights: see the week, month and year, and step back in time", async ({
  page,
  request,
}, testInfo) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await signUp(page, request, uniqueEmail(testInfo));
  await openScreen(page, "Insights");
  await expect(page.getByText(/^Nothing logged in this week/)).toBeVisible();

  await addDemoData(page);
  // Coming back to the screen always refreshes it.
  await openScreen(page, "Today");
  await openScreen(page, "Insights");

  const spent = page.getByRole("article", { name: "Spent" });
  await expect(spent.getByText("NPR 1,250.00").first()).toBeVisible();
  await expect(page.getByRole("article", { name: "Sleep, daily average" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Next week" })).toBeDisabled();
  await page.screenshot({ path: testInfo.outputPath("insights-week.png"), fullPage: true });

  await page.getByRole("button", { name: "Previous week" }).click();
  // The demo workout was exactly a week ago.
  await expect(page.getByRole("article", { name: "Workouts" })).toBeVisible();
  await expect(
    page.getByRole("article", { name: "Weight lifted" }).getByText("1,440 kg").first(),
  ).toBeVisible();
  await page.getByRole("button", { name: "This week" }).click();
  await expect(page.getByRole("button", { name: "Next week" })).toBeDisabled();

  await page.getByRole("radio", { name: "Month" }).check({ force: true });
  await expect(page.getByRole("button", { name: "Previous month" })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("insights-month.png"), fullPage: true });
  await page.getByRole("radio", { name: "Year" }).check({ force: true });
  await expect(page.getByRole("button", { name: "Previous year" })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("insights-year.png"), fullPage: true });
});
