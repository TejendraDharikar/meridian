import { expect, test, type Page } from "@playwright/test";
import { signUp, uniqueEmail } from "../support/accounts.js";
import { expectNoAccessibilityViolations } from "../support/accessibility.js";
import { kathmanduDay } from "../support/demo-data.js";

/** A day in the month `monthsAgo` before this one (the 5th, so it exists in every month). */
function dayMonthsAgo(monthsAgo: number): string {
  const date = new Date(`${kathmanduDay().slice(0, 7)}-05T00:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() - monthsAgo);
  return date.toISOString().slice(0, 10);
}

function trends(page: Page) {
  return page.getByRole("region", { name: "Trends" });
}

/** Two months of salary and rent, through the API with the page's session. */
async function addTwoMonthsOfMoney(page: Page) {
  for (const monthsAgo of [1, 2]) {
    for (const data of [
      { type: "INCOME", amountMinor: 5_000_000, date: dayMonthsAgo(monthsAgo) },
      {
        type: "EXPENSE",
        amountMinor: 2_000_000 + monthsAgo * 500_000,
        date: dayMonthsAgo(monthsAgo),
      },
    ]) {
      const response = await page.request.post("/v1/transactions", { data });
      expect(response.ok()).toBe(true);
    }
  }
}

test("trends: averages, savings rate, chart and table over 3, 6 and 12 months", async ({
  page,
  request,
}, testInfo) => {
  await signUp(page, request, uniqueEmail(testInfo));
  await addTwoMonthsOfMoney(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/money");
  await page
    .getByRole("navigation", { name: "Money views" })
    .getByRole("link", { name: "Trends" })
    .click();
  await expect(page).toHaveURL(/\/money\?view=trends$/);

  // 100,000 in and 55,000 out over six months.
  await expect(trends(page)).toContainText(/Average income\s*NPR\s16,666\.67/);
  await expect(trends(page)).toContainText(/Savings rate\s*45%/);
  await expect(trends(page).getByRole("button", { name: /Open this month$/ })).toHaveCount(6);
  await trends(page).screenshot({ path: testInfo.outputPath("trends-6.png") });

  await trends(page).getByRole("radio", { name: "12 months" }).check({ force: true });
  await expect(trends(page).getByRole("button", { name: /Open this month$/ })).toHaveCount(12);
  // Twelve months must still fit a phone without scrolling sideways.
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await trends(page)
    .getByRole("button", { name: /Open this month$/ })
    .nth(10)
    .hover();
  await trends(page).screenshot({ path: testInfo.outputPath("trends-12-hover.png") });

  await trends(page).getByText("Show as a table").click();
  await expect(trends(page).getByRole("row", { name: /^Total/ })).toContainText(/NPR\s100,000\.00/);

  for (const theme of ["Light", "Dark"] as const) {
    await page.getByRole("link", { name: "Settings" }).click();
    await page.getByRole("radio", { name: theme }).check({ force: true });
    await page.goto("/money?view=trends");
    await expect(trends(page).getByRole("button", { name: /Open this month$/ })).toHaveCount(6);
    await expectNoAccessibilityViolations(page, `Money trends (${theme})`);
  }
  await trends(page).screenshot({ path: testInfo.outputPath("trends-dark.png") });

  // Pressing a month opens it in the month view; the Trends tab then ends at that month.
  await trends(page)
    .getByRole("button", { name: /Open this month$/ })
    .nth(4)
    .click();
  await expect(page).toHaveURL(/\/money\?month=\d{4}-\d{2}$/);
  await expect(page.getByRole("region", { name: "Month totals" })).toBeVisible();
  await page
    .getByRole("navigation", { name: "Money views" })
    .getByRole("link", { name: "Trends" })
    .click();
  await expect(page).toHaveURL(/\/money\?month=\d{4}-\d{2}&view=trends$/);
  await expect(trends(page)).toContainText(/You spent NPR\s[\d,.]+ (less|more) than in/);
});
