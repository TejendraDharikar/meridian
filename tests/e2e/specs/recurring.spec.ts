import { expect, test, type Page } from "@playwright/test";
import { signUp, uniqueEmail } from "../support/accounts.js";
import { expectNoAccessibilityViolations } from "../support/accessibility.js";
import { kathmanduDay } from "../support/demo-data.js";

/** The 1st of the month two months before this one. */
function firstOfTwoMonthsAgo(): string {
  const date = new Date(`${kathmanduDay().slice(0, 7)}-01T00:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() - 2);
  return date.toISOString().slice(0, 10);
}

function repeating(page: Page) {
  return page.getByRole("region", { name: "Repeating" });
}

function transactions(page: Page) {
  return page.getByRole("region", { name: "Transactions" });
}

test("repeating: add rent from two months ago, see it recorded, pause it and stop it", async ({
  page,
  request,
}, testInfo) => {
  await signUp(page, request, uniqueEmail(testInfo));
  await page.goto("/money");
  await expect(repeating(page).getByText(/Nothing repeats yet/)).toBeVisible();

  await repeating(page).getByRole("button", { name: "Add a repeating transaction" }).click();
  const form = page.getByRole("form", { name: "Add a repeating transaction" });
  await form.getByLabel("Amount (NPR)").fill("25,000");
  await form.getByLabel("Category").selectOption({ label: "Rent" });
  await form.getByLabel("Note (optional)").fill("Flat rent");
  await form.getByLabel("First date").fill(firstOfTwoMonthsAgo());
  await form.getByRole("button", { name: "Add repeating transaction" }).click();
  await expect(form).toHaveCount(0);

  // Folded into one line until shown; this month's repeat is recorded and tagged, as was last month's.
  await expect(repeating(page)).toContainText(/1 repeating · Next: .+ for Flat rent/);
  await repeating(page).getByRole("button", { name: "Show" }).click();
  await expect(repeating(page)).toContainText("Monthly on the 1st");
  await expect(transactions(page).getByText("Repeats monthly")).toHaveCount(1);
  await page.getByRole("button", { name: "Previous month" }).click();
  await expect(transactions(page).getByText("Repeats monthly")).toHaveCount(1);
  await page.getByRole("button", { name: "This month" }).click();

  await page.emulateMedia({ reducedMotion: "reduce" });
  await expectNoAccessibilityViolations(page, "Money with a repeating transaction");

  await repeating(page).getByRole("button", { name: "Pause Flat rent" }).click();
  await expect(repeating(page)).toContainText("Paused");
  await repeating(page).getByRole("button", { name: "Resume Flat rent" }).click();
  await expect(repeating(page)).toContainText(/Next: /);

  await repeating(page).getByRole("button", { name: "Delete Flat rent" }).click();
  await expect(repeating(page)).toContainText("Transactions already recorded stay");
  await repeating(page).getByRole("button", { name: "Delete", exact: true }).click();
  await expect(repeating(page).getByText(/Nothing repeats yet/)).toBeVisible();
  // The recorded rent stays, no longer tagged.
  await expect(transactions(page).getByText("Flat rent")).toBeVisible();
  await expect(transactions(page).getByText("Repeats monthly")).toHaveCount(0);
});
