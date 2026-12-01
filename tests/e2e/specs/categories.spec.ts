import { expect, test, type Page } from "@playwright/test";
import { signUp, uniqueEmail } from "../support/accounts.js";

function categoryList(page: Page) {
  return page.getByRole("list", { name: "Categories" });
}

function transactionRows(page: Page) {
  return page.getByRole("region", { name: "Transactions" }).getByRole("listitem");
}

async function addFoodExpense(page: Page) {
  await page.getByRole("button", { name: "New transaction" }).click();
  const form = page.getByRole("form", { name: "Add a transaction" });
  await form.getByLabel(/^Amount/).fill("500");
  await form.getByLabel("Category").selectOption({ label: "Food" });
  await form.getByRole("button", { name: "Add transaction" }).click();
  await expect(form).toHaveCount(0);
}

test("categories: rename, recolour and delete in Settings, and Money follows", async ({
  page,
  request,
}, testInfo) => {
  await signUp(page, request, uniqueEmail(testInfo));
  await page.goto("/money");
  await addFoodExpense(page);
  await expect(transactionRows(page).getByText("Food")).toBeVisible();

  await page.getByRole("link", { name: "Settings" }).click();
  await categoryList(page).getByRole("button", { name: "Edit Food" }).click();
  const form = page.getByRole("form", { name: "Edit Food" });
  await form.getByLabel("Name").fill("Groceries");
  await form.getByRole("radio", { name: "Purple" }).check({ force: true });
  await form.getByRole("button", { name: "Save changes" }).click();
  await expect(categoryList(page).getByText("Groceries")).toBeVisible();

  await page.getByRole("link", { name: "Money" }).click();
  await expect(transactionRows(page).getByText("Groceries")).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Spending by category" }).getByText("Groceries"),
  ).toBeVisible();

  await page.getByRole("link", { name: "Settings" }).click();
  await categoryList(page).getByRole("button", { name: "Delete Groceries" }).click();
  await expect(categoryList(page)).toContainText("Its expenses become Uncategorised");
  await categoryList(page).getByRole("button", { name: "Delete", exact: true }).click();
  await expect(categoryList(page).getByText("Groceries")).toHaveCount(0);

  await page.getByRole("link", { name: "Money" }).click();
  await expect(transactionRows(page).getByText("Uncategorised")).toBeVisible();
});
