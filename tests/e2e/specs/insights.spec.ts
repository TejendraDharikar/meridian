import { expect, test } from "@playwright/test";
import { signUp, uniqueEmail } from "../support/accounts.js";
import { expectNoAccessibilityViolations } from "../support/accessibility.js";
import { addDemoData, kathmanduDay } from "../support/demo-data.js";
import { openScreen } from "../support/navigation.js";

const DAYS_PER_WEEK = 7;
const MONDAY = 1;

/** Noon next Monday in Kathmandu, when the days until now are "last week". */
function nextMonday(): Date {
  const weekday = new Date(`${kathmanduDay()}T00:00:00Z`).getUTCDay();
  const daysAhead = (MONDAY - weekday + DAYS_PER_WEEK) % DAYS_PER_WEEK || DAYS_PER_WEEK;
  return new Date(`${kathmanduDay(daysAhead)}T12:00:00+05:45`);
}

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

test("weekly review: on Monday, Today sums up last week, links to it and can be closed", async ({
  page,
  request,
}, testInfo) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await signUp(page, request, uniqueEmail(testInfo));
  await addDemoData(page);
  await page.clock.setFixedTime(nextMonday());
  await page.goto("/today");

  const review = page.getByRole("region", { name: "Your week" });
  await expect(review.getByText(/^You spent NPR\s1,250\.00/)).toBeVisible();
  await expect(review.getByText(/^Sleep averaged/)).toBeVisible();
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    await page.screenshot({ path: testInfo.outputPath(`review-${colorScheme}.png`) });
    await expectNoAccessibilityViolations(page, `Weekly review (${colorScheme})`);
  }

  await review.getByRole("link", { name: "See the charts" }).click();
  await expect(page).toHaveURL(/\/insights\?week=\d{4}-\d{2}-\d{2}$/);
  await expect(page.getByText("Whole week")).toBeVisible();
  await expect(page.getByRole("article", { name: "Spent" })).toBeVisible();
  // The tab goes back to the current week, not the linked one.
  await openScreen(page, "Insights");
  await expect(page.getByText("This week so far")).toBeVisible();

  await openScreen(page, "Today");
  await review.getByRole("button", { name: "Close your week" }).click();
  await expect(review).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Activities" })).toBeVisible();
  await expect(review).toHaveCount(0);
});
