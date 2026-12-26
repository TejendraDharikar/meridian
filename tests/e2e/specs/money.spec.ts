import { expect, test, type Page } from "@playwright/test";
import { signUp, uniqueEmail } from "../support/accounts.js";
import { expectNoAccessibilityViolations } from "../support/accessibility.js";
import { kathmanduDay } from "../support/demo-data.js";

function hero(page: Page) {
  return page.getByRole("region", { name: "Month totals" });
}

function transactions(page: Page) {
  return page.getByRole("region", { name: "Transactions" });
}

/** The rows only, not the day headings and totals above each group. */
function transactionRows(page: Page) {
  return transactions(page).getByRole("listitem");
}

function spending(page: Page) {
  return page.getByRole("region", { name: "Spending by category" });
}

/** A labelled total in the hero, e.g. "Net". The count-up settles on the final value. */
function heroTotal(page: Page, label: string) {
  return hero(page)
    .locator("div", { has: page.getByText(label, { exact: true }) })
    .locator("dd");
}

interface NewTransaction {
  type: "Expense" | "Income";
  amount: string;
  category: string;
  note?: string;
}

/** The add form opens from "New transaction" and closes again after saving. */
async function openTransactionForm(page: Page) {
  await page.getByRole("button", { name: "New transaction" }).click();
  return page.getByRole("form", { name: "Add a transaction" });
}

async function addTransaction(page: Page, { type, amount, category, note }: NewTransaction) {
  const form = await openTransactionForm(page);
  await form.getByRole("radio", { name: type }).check({ force: true });
  await form.getByLabel(/^Amount/).fill(amount);
  await form.getByLabel("Category").selectOption({ label: category });
  if (note) await form.getByLabel("Note (optional)").fill(note);
  await form.getByRole("button", { name: "Add transaction" }).click();
}

test("money: add, edit and delete transactions and see totals and spending update", async ({
  page,
  request,
}, testInfo) => {
  await signUp(page, request, uniqueEmail(testInfo));
  await page.getByRole("link", { name: "Money" }).click();
  await expect(page).toHaveURL(/\/money$/);
  await expect(page.getByRole("link", { name: "Money" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByText("No transactions this month")).toBeVisible();
  await expect(page.getByText("No spending recorded this month.")).toBeVisible();

  // Starter categories (Food, Salary) come with every new account.
  await addTransaction(page, {
    type: "Expense",
    amount: "1,250.50",
    category: "Food",
    note: "Lunch",
  });
  await expect(transactionRows(page).getByText("−NPR 1,250.50")).toBeVisible();
  await addTransaction(page, { type: "Income", amount: "50000", category: "Salary" });
  await expect(transactionRows(page).getByText("+NPR 50,000.00")).toBeVisible();

  await expect(heroTotal(page, "Income")).toHaveText("NPR 50,000.00");
  await expect(heroTotal(page, "Spent")).toHaveText("NPR 1,250.50");
  await expect(heroTotal(page, "Net")).toHaveText(/^NPR\s48,749\.50\s*97% of income saved so far$/);
  await expect(spending(page).getByText("Food")).toBeVisible();
  await expect(page.getByRole("img", { name: "Share of spending: Food 100%" })).toBeVisible();
  await expect(
    page.getByRole("img", {
      name: /^Income and spending per week: highest income NPR\s50,000\.00/,
    }),
  ).toBeVisible();

  await transactions(page)
    .getByRole("button", { name: /^Edit Food expense/ })
    .click();
  const editForm = page.getByRole("form", { name: "Edit transaction" });
  await expect(editForm.getByLabel("Amount (NPR)")).toHaveValue("1250.50");
  await editForm.getByLabel("Amount (NPR)").fill("2000");
  await editForm.getByRole("button", { name: "Save changes" }).click();
  await expect(transactionRows(page).getByText("−NPR 2,000.00")).toBeVisible();
  await expect(heroTotal(page, "Net")).toHaveText(/^NPR\s48,000\.00\s*96% of income saved so far$/);

  await transactions(page)
    .getByRole("button", { name: /^Delete Salary income/ })
    .click();
  await transactions(page).getByRole("button", { name: "Delete", exact: true }).click();
  await expect(transactionRows(page).getByText("+NPR 50,000.00")).toHaveCount(0);
  await expect(heroTotal(page, "Net")).toHaveText("-NPR 2,000.00");

  await page.getByRole("button", { name: "Previous month" }).click();
  await expect(page).toHaveURL(/\/money\?month=\d{4}-\d{2}$/);
  await expect(page.getByText("No transactions this month")).toBeVisible();
  await page.getByRole("button", { name: "This month" }).click();
  await expect(page).toHaveURL(/\/money$/);
  await expect(transactionRows(page).getByText("−NPR 2,000.00")).toBeVisible();
});

test("money: changing the currency keeps old transactions in their own currency", async ({
  page,
  request,
}, testInfo) => {
  await signUp(page, request, uniqueEmail(testInfo));
  await page.goto("/money");
  await addTransaction(page, { type: "Expense", amount: "100", category: "Food" });
  await expect(transactionRows(page).getByText("−NPR 100.00")).toBeVisible();

  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByLabel("Currency", { exact: true }).selectOption("USD");
  await page.getByRole("button", { name: "Save currency" }).click();
  await expect(page.getByRole("status")).toHaveText("Saved");

  await page.getByRole("link", { name: "Money" }).click();
  await expect((await openTransactionForm(page)).getByLabel("Amount (USD)")).toBeVisible();
  await expect(heroTotal(page, "Spent")).toHaveText("$0.00");
  await expect(hero(page).getByText(/NPR: income NPR\s0\.00, spent NPR\s100\.00/)).toBeVisible();
  await expect(transactionRows(page).getByText("−NPR 100.00")).toBeVisible();
});

test("money: an amount with too many decimals is caught before anything is sent", async ({
  page,
  request,
}, testInfo) => {
  await signUp(page, request, uniqueEmail(testInfo));
  await page.goto("/money");

  const form = await openTransactionForm(page);
  await form.getByLabel("Amount (NPR)").fill("10.555");
  await form.getByRole("button", { name: "Add transaction" }).click();

  await expect(form.getByText("Enter an amount above 0 with up to 2 decimals")).toBeVisible();
  await expect(page.getByText("No transactions this month")).toBeVisible();
});

test("New transaction opens the form in view with the cursor in the quick line", async ({
  page,
  request,
}, testInfo) => {
  await signUp(page, request, uniqueEmail(testInfo));
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Money" }).click();

  const form = await openTransactionForm(page);

  await expect(page.getByLabel("Type it in one line")).toBeFocused();
  await expect(form).toBeInViewport();
  await form.getByRole("button", { name: "Cancel" }).click();
  await expect(form).toHaveCount(0);
});

test("money: quick add fills in the form from one line and remembers the category", async ({
  page,
  request,
}, testInfo) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await signUp(page, request, uniqueEmail(testInfo));
  await page.goto("/money");

  let form = await openTransactionForm(page);
  await page.keyboard.type("spent 1,250 on momo today");
  await page.keyboard.press("Enter");
  await expect(form.getByLabel(/^Amount/)).toHaveValue("1250");
  await expect(form.getByLabel("Date")).toHaveValue(kathmanduDay());
  await expect(form.getByLabel("Note (optional)")).toHaveValue("momo");
  await expect(page.getByText(/except the category/)).toBeVisible();
  await form.getByLabel("Category").selectOption({ label: "Food" });
  await form.getByRole("button", { name: "Add transaction" }).click();
  await expect(transactionRows(page).getByText("−NPR 1,250.00")).toBeVisible();

  form = await openTransactionForm(page);
  await page.keyboard.type("300 momo");
  await page.keyboard.press("Enter");
  await expect(form.getByLabel("Category").locator("option:checked")).toHaveText("Food");
  // What was filled in must be in view to be checked, down to the button.
  await expect(form.getByLabel(/^Amount/)).toBeInViewport({ ratio: 1 });
  await expect(form.getByRole("button", { name: "Add transaction" })).toBeInViewport({ ratio: 1 });
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    await page.screenshot({ path: testInfo.outputPath(`quick-add-${colorScheme}.png`) });
    await expectNoAccessibilityViolations(page, `Quick add (${colorScheme})`);
  }

  // The cursor is on the button by now, so a second Enter saves.
  await page.keyboard.press("Enter");
  await expect(transactionRows(page).getByText("−NPR 300.00")).toBeVisible();
});
