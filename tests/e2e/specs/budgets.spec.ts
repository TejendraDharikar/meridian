import { expect, test, type Page } from "@playwright/test";
import { signUp, uniqueEmail } from "../support/accounts.js";
import { expectNoAccessibilityViolations } from "../support/accessibility.js";

/** Budgets live in the month's spending list (ADR 0022). */
function budgets(page: Page) {
  return page.getByRole("region", { name: "Spending by category" });
}

/** One budget row, found by its category name. */
function budgetRow(page: Page, category: string) {
  return budgets(page).getByRole("listitem").filter({ hasText: category });
}

async function addBudget(page: Page, category: string, limit: string) {
  await budgets(page).getByRole("button", { name: "Set a budget" }).click();
  const form = page.getByRole("form", { name: "Add a budget" });
  await form.getByLabel("Category").selectOption({ label: category });
  await form.getByLabel("Monthly limit (NPR)").fill(limit);
  await form.getByRole("button", { name: "Add budget" }).click();
  await expect(form).toHaveCount(0);
}

async function addExpense(page: Page, category: string, amount: string) {
  await page.getByRole("button", { name: "New transaction" }).click();
  const form = page.getByRole("form", { name: "Add a transaction" });
  await form.getByLabel(/^Amount/).fill(amount);
  await form.getByLabel("Category").selectOption({ label: category });
  await form.getByRole("button", { name: "Add transaction" }).click();
  await expect(form).toHaveCount(0);
}

async function chooseTheme(page: Page, theme: "Light" | "Dark") {
  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByRole("radio", { name: theme }).check({ force: true });
  await page.getByRole("link", { name: "Money" }).click();
}

test("budgets: set limits, get warned as spending reaches and passes them, edit and delete", async ({
  page,
  request,
}, testInfo) => {
  await signUp(page, request, uniqueEmail(testInfo));
  await page.goto("/money");
  await expect(budgets(page).getByText("No spending recorded this month.")).toBeVisible();

  // Starter expense categories (Food, Transport) come with every new account.
  await addBudget(page, "Food", "1,000");
  await expect(budgetRow(page, "Food")).toContainText("On track");
  await expect(budgetRow(page, "Food")).toContainText(/NPR\s1,000\.00 left/);
  await addBudget(page, "Transport", "500");

  await addExpense(page, "Food", "900");
  await expect(budgetRow(page, "Food")).toContainText("Near the limit");
  await expect(budgetRow(page, "Food")).toContainText(/NPR\s100\.00 left/);
  // The form warns before an expense passes its budget, but still saves it.
  await page.getByRole("button", { name: "New transaction" }).click();
  const form = page.getByRole("form", { name: "Add a transaction" });
  await form.getByLabel("Category").selectOption({ label: "Transport" });
  await form.getByLabel(/^Amount/).fill("600");
  await expect(form.getByRole("status")).toHaveText(
    /This puts Transport NPR\s100\.00 over its NPR\s500\.00 budget/,
  );
  await form.getByRole("button", { name: "Add transaction" }).click();
  await expect(budgetRow(page, "Transport")).toContainText("Over budget");
  await expect(
    page.getByRole("region", { name: "Month totals" }).getByRole("link", {
      name: "Transport is over budget · Food is near its limit",
    }),
  ).toBeVisible();
  await expect(budgetRow(page, "Transport")).toContainText(/NPR\s100\.00 over/);

  // The warning and danger colours must stay readable in both themes.
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const theme of ["Light", "Dark"] as const) {
    await chooseTheme(page, theme);
    await expect(budgetRow(page, "Transport")).toContainText("Over budget");
    await expectNoAccessibilityViolations(page, `Money budgets (${theme})`);
  }

  await budgets(page).getByRole("button", { name: "Edit the Food budget" }).click();
  const editForm = page.getByRole("form", { name: "Edit Food budget" });
  await expect(editForm.getByLabel("Monthly limit (NPR)")).toHaveValue("1000.00");
  await editForm.getByLabel("Monthly limit (NPR)").fill("2000");
  await editForm.getByRole("button", { name: "Save changes" }).click();
  await expect(budgetRow(page, "Food")).toContainText("On track");
  await expect(budgetRow(page, "Food")).toContainText(/NPR\s1,100\.00 left/);

  await budgets(page).getByRole("button", { name: "Delete the Transport budget" }).click();
  await budgets(page).getByRole("button", { name: "Delete", exact: true }).click();
  // Transport still has spending, so it stays in the list as a plain row that can be budgeted again.
  await expect(budgetRow(page, "Transport")).not.toContainText("Over budget");
  await expect(
    budgets(page).getByRole("button", { name: "Set budget for Transport" }),
  ).toBeVisible();

  // The same limit applies every month; last month had no spending.
  await page.getByRole("button", { name: "Previous month" }).click();
  await expect(budgetRow(page, "Food")).toContainText(/NPR\s0\.00 of NPR\s2,000\.00/);
});
