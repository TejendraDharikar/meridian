import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Category } from "@/features/categories/types";
import { MoneyScreen } from "@/features/money/components/money-screen";
import { apiUrl } from "@tests/support/api-url";
import { useFakeMoneyApi } from "@tests/support/fake-money-api";
import { problem, PROBLEM_HEADERS } from "@tests/support/fixtures";
import {
  FOOD,
  makeBudget,
  makeTransaction,
  RENT,
  SALARY,
  TEST_MONTH,
} from "@tests/support/money-fixtures";
import { server } from "@tests/support/msw-server";
import { renderWithProviders } from "@tests/support/render-with-providers";

const FUN: Category = { ...FOOD, id: "0194f0c2-0000-7000-8000-000000000199", name: "Fun" };

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-11-20T06:00:00Z"));
});

afterEach(() => {
  vi.useRealTimers();
});

function renderMoney() {
  renderWithProviders(<MoneyScreen requestedMonth={TEST_MONTH} requestedView={undefined} />);
  return screen.findByRole("region", { name: "Spending by category" });
}

/** Intl puts a no-break space after the currency code; compare with plain spaces. */
function plainText(element: HTMLElement): string {
  return element.textContent.replace(/\u00a0/g, " ");
}

async function openNewBudget(section: HTMLElement) {
  const user = userEvent.setup();
  await user.click(await within(section).findByRole("button", { name: "Set a budget" }));
  return { user, form: within(section).getByRole("form", { name: "Add a budget" }) };
}

describe("Budgets", () => {
  it("shows each budget's spending, status and what is left or over, largest spending first", async () => {
    useFakeMoneyApi({
      categories: [FOOD, RENT, FUN],
      budgets: [
        makeBudget({ categoryId: RENT.id, amountMinor: 500_000 }),
        makeBudget({ categoryId: FOOD.id, amountMinor: 100_000 }),
        makeBudget({ categoryId: FUN.id, amountMinor: 10_000 }),
      ],
      transactions: [
        makeTransaction({ categoryId: FOOD.id, amountMinor: 20_000 }),
        makeTransaction({ categoryId: RENT.id, amountMinor: 600_000 }),
        makeTransaction({ categoryId: FUN.id, amountMinor: 9_000 }),
        makeTransaction({ categoryId: FOOD.id, amountMinor: 99_999, date: "2026-10-31" }),
      ],
    });

    const section = await renderMoney();

    const rows = await within(section).findAllByRole("listitem");
    expect(rows.map(plainText)).toEqual([
      expect.stringMatching(/^RentOver budgetNPR 6,000\.00 of NPR 5,000\.00NPR 1,000\.00 over/),
      expect.stringMatching(/^FoodOn trackNPR 200\.00 of NPR 1,000\.00NPR 800\.00 left/),
      expect.stringMatching(/^FunNear the limitNPR 90\.00 of NPR 100\.00NPR 10\.00 left/),
    ]);
  });

  it("offers a budget for a category with spending, set in place", async () => {
    const api = useFakeMoneyApi({
      categories: [FOOD],
      transactions: [makeTransaction({ categoryId: FOOD.id, amountMinor: 30_000 })],
    });
    const section = await renderMoney();
    const user = userEvent.setup();

    await user.click(await within(section).findByRole("button", { name: "Set budget for Food" }));
    const form = within(section).getByRole("form", { name: "Set a Food budget" });
    expect(within(form).queryByLabelText("Category")).not.toBeInTheDocument();
    await user.type(within(form).getByLabelText("Monthly limit (NPR)"), "1,000");
    await user.click(within(form).getByRole("button", { name: "Add budget" }));

    expect(await within(section).findByText("On track")).toBeInTheDocument();
    expect(api.requests).toContainEqual({
      method: "POST",
      path: "/v1/budgets",
      body: { categoryId: FOOD.id, amountMinor: 100_000 },
    });
  });

  it("adds a budget for a category that has none, in the account currency", async () => {
    const api = useFakeMoneyApi({
      categories: [FOOD, RENT, SALARY],
      budgets: [makeBudget({ categoryId: RENT.id })],
      transactions: [makeTransaction({ categoryId: FOOD.id, amountMinor: 30_000 })],
    });
    const section = await renderMoney();
    const { user, form } = await openNewBudget(section);

    const category = within(form).getByLabelText("Category");
    await waitFor(() => {
      expect(
        within(category)
          .getAllByRole("option")
          .map((option) => option.textContent),
      ).toEqual(["Select a category", "Food"]);
    });
    await user.selectOptions(category, FOOD.id);
    await user.type(within(form).getByLabelText("Monthly limit (NPR)"), "1,000");
    await user.click(within(form).getByRole("button", { name: "Add budget" }));

    await waitFor(() => {
      expect(within(section).getAllByRole("listitem").map(plainText)[0]).toMatch(
        /^FoodOn trackNPR 300\.00 of NPR 1,000\.00/,
      );
    });
    expect(within(section).queryByRole("form", { name: "Add a budget" })).not.toBeInTheDocument();
    expect(api.requests).toContainEqual({
      method: "POST",
      path: "/v1/budgets",
      body: { categoryId: FOOD.id, amountMinor: 100_000 },
    });
  });

  it("asks for a category and a valid limit before saving", async () => {
    const api = useFakeMoneyApi({ categories: [FOOD] });
    const section = await renderMoney();
    const { user, form } = await openNewBudget(section);

    await user.type(within(form).getByLabelText("Monthly limit (NPR)"), "0");
    await user.click(within(form).getByRole("button", { name: "Add budget" }));

    expect(await within(form).findByText("Choose a category")).toBeInTheDocument();
    expect(within(form).getByText(/Enter an amount above 0/)).toBeInTheDocument();
    expect(api.requests).toEqual([]);
  });

  it("shows a clash with an existing budget on the category field", async () => {
    useFakeMoneyApi({ categories: [FOOD] });
    server.use(
      http.post(apiUrl("/v1/budgets"), () =>
        HttpResponse.json(problem(409, "Conflict"), { status: 409, headers: PROBLEM_HEADERS }),
      ),
    );
    const section = await renderMoney();
    const { user, form } = await openNewBudget(section);

    await waitFor(() => {
      expect(within(form).getByRole("option", { name: "Food" })).toBeInTheDocument();
    });
    await user.selectOptions(within(form).getByLabelText("Category"), FOOD.id);
    await user.type(within(form).getByLabelText("Monthly limit (NPR)"), "500");
    await user.click(within(form).getByRole("button", { name: "Add budget" }));

    expect(await within(form).findByText("This category already has a budget")).toBeInTheDocument();
  });

  it("changes a budget's limit in place", async () => {
    const api = useFakeMoneyApi({
      categories: [FOOD],
      budgets: [makeBudget({ id: "0194f0c2-0000-7000-8000-000000000777", amountMinor: 100_000 })],
    });
    const section = await renderMoney();
    const user = userEvent.setup();

    await user.click(await within(section).findByRole("button", { name: "Edit the Food budget" }));
    const form = within(section).getByRole("form", { name: "Edit Food budget" });
    const limit = within(form).getByLabelText("Monthly limit (NPR)");
    expect(limit).toHaveValue("1000.00");
    await user.clear(limit);
    await user.type(limit, "2500");
    await user.click(within(form).getByRole("button", { name: "Save changes" }));

    await waitFor(() => {
      expect(plainText(within(section).getByRole("listitem"))).toContain("of NPR 2,500.00");
    });
    expect(api.requests).toContainEqual({
      method: "PATCH",
      path: "/v1/budgets/0194f0c2-0000-7000-8000-000000000777",
      body: { amountMinor: 250_000 },
    });
  });

  it("deletes a budget after confirming", async () => {
    useFakeMoneyApi({ categories: [FOOD], budgets: [makeBudget()] });
    const section = await renderMoney();
    const user = userEvent.setup();

    await user.click(
      await within(section).findByRole("button", { name: "Delete the Food budget" }),
    );
    await user.click(within(section).getByRole("button", { name: "Delete" }));

    expect(
      await within(section).findByText("No spending recorded this month."),
    ).toBeInTheDocument();
  });

  it("offers a retry when budgets cannot load", async () => {
    const options = { categories: [FOOD], budgets: [makeBudget()] };
    useFakeMoneyApi(options);
    // Not `once`: the month totals also ask for budgets and would retry a single failure.
    server.use(
      http.get(apiUrl("/v1/budgets"), () =>
        HttpResponse.json(problem(500, "Internal Server Error"), {
          status: 500,
          headers: PROBLEM_HEADERS,
        }),
      ),
    );
    const section = await renderMoney();

    expect(await within(section).findByText(/could not load your spending/)).toBeInTheDocument();
    useFakeMoneyApi(options);
    await userEvent.setup().click(within(section).getByRole("button", { name: "Try again" }));

    expect(await within(section).findByText("Food")).toBeInTheDocument();
  });

  it("refreshes a budget's spending after a new transaction", async () => {
    useFakeMoneyApi({ categories: [FOOD], budgets: [makeBudget({ amountMinor: 100_000 })] });
    const section = await renderMoney();
    const user = userEvent.setup();
    expect(await within(section).findByText("On track")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "New transaction" }));
    const form = screen.getByRole("form", { name: "Add a transaction" });
    await waitFor(() => {
      expect(within(form).getByRole("option", { name: "Food" })).toBeInTheDocument();
    });
    await user.type(within(form).getByLabelText("Amount (NPR)"), "1,200");
    await user.selectOptions(within(form).getByLabelText("Category"), FOOD.id);
    await user.click(within(form).getByRole("button", { name: "Add transaction" }));

    expect(await within(section).findByText("Over budget")).toBeInTheDocument();
  });
});

describe("Budget alerts", () => {
  function hero() {
    return screen.getByRole("region", { name: "Month totals" });
  }

  async function openTransactionForm() {
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "New transaction" }));
    const form = screen.getByRole("form", { name: "Add a transaction" });
    await waitFor(() => {
      expect(within(form).getByRole("option", { name: "Food" })).toBeInTheDocument();
    });
    return { user, form };
  }

  const WARNING = /This puts Food NPR\s100\.00 over its NPR\s1,000\.00 budget/;

  it("names budgets over and near their limit in the month totals, linking to Budgets", async () => {
    useFakeMoneyApi({
      categories: [FOOD, RENT, FUN],
      budgets: [
        makeBudget({ categoryId: FOOD.id, amountMinor: 100_000 }),
        makeBudget({ categoryId: FUN.id, amountMinor: 10_000 }),
        makeBudget({ categoryId: RENT.id, amountMinor: 10_000 }),
      ],
      transactions: [
        makeTransaction({ categoryId: FUN.id, amountMinor: 9_000 }),
        makeTransaction({ categoryId: RENT.id, amountMinor: 20_000 }),
      ],
    });
    await renderMoney();

    const link = await within(hero()).findByRole("link", {
      name: "Rent is over budget · Fun is near its limit",
    });
    expect(link).toHaveAttribute("href", "#budgets");
    expect(document.getElementById("budgets")).toHaveAccessibleName("Spending by category");
  });

  it("says nothing in the month totals while every budget is on track", async () => {
    useFakeMoneyApi({ categories: [FOOD], budgets: [makeBudget()] });
    const section = await renderMoney();

    expect(await within(section).findByText("On track")).toBeInTheDocument();
    expect(within(hero()).queryByRole("link")).not.toBeInTheDocument();
  });

  it("warns while typing an expense that would pass its budget, but still saves it", async () => {
    useFakeMoneyApi({
      categories: [FOOD, SALARY],
      budgets: [makeBudget({ amountMinor: 100_000 })],
      transactions: [makeTransaction({ categoryId: FOOD.id, amountMinor: 70_000 })],
    });
    await renderMoney();
    const { user, form } = await openTransactionForm();

    await user.selectOptions(within(form).getByLabelText("Category"), FOOD.id);
    await user.type(within(form).getByLabelText("Amount (NPR)"), "300");
    expect(within(form).queryByText(/This puts/)).not.toBeInTheDocument();

    await user.clear(within(form).getByLabelText("Amount (NPR)"));
    await user.type(within(form).getByLabelText("Amount (NPR)"), "400");
    expect(await within(form).findByText(WARNING)).toBeInTheDocument();

    await user.click(within(form).getByRole("button", { name: "Add transaction" }));
    expect(
      await within(screen.getByRole("region", { name: "Spending by category" })).findByText(
        "Over budget",
      ),
    ).toBeInTheDocument();
  });

  it("does not warn for another month, income or a budget in another currency", async () => {
    useFakeMoneyApi({
      categories: [FOOD, RENT, SALARY],
      budgets: [
        makeBudget({ categoryId: FOOD.id, amountMinor: 100_000 }),
        makeBudget({ categoryId: RENT.id, amountMinor: 100, currency: "USD" }),
      ],
      transactions: [makeTransaction({ categoryId: FOOD.id, amountMinor: 70_000 })],
    });
    await renderMoney();
    const { user, form } = await openTransactionForm();
    await user.selectOptions(within(form).getByLabelText("Category"), FOOD.id);
    await user.type(within(form).getByLabelText("Amount (NPR)"), "400");
    expect(await within(form).findByText(WARNING)).toBeInTheDocument();

    const date = within(form).getByLabelText("Date");
    await user.clear(date);
    await user.type(date, "2026-10-15");
    await waitFor(() => {
      expect(within(form).queryByText(/This puts/)).not.toBeInTheDocument();
    });

    await user.clear(date);
    await user.type(date, "2026-11-15");
    await user.selectOptions(within(form).getByLabelText("Category"), RENT.id);
    await waitFor(() => {
      expect(within(form).queryByText(/This puts/)).not.toBeInTheDocument();
    });

    await user.click(within(form).getByRole("radio", { name: "Income" }));
    expect(within(form).queryByText(/This puts/)).not.toBeInTheDocument();
  });

  it("does not count an edited expense twice", async () => {
    useFakeMoneyApi({
      categories: [FOOD],
      budgets: [makeBudget({ amountMinor: 100_000 })],
      transactions: [
        makeTransaction({ categoryId: FOOD.id, amountMinor: 50_000 }),
        makeTransaction({ categoryId: FOOD.id, amountMinor: 20_000, note: "Edit me" }),
      ],
    });
    await renderMoney();
    const user = userEvent.setup();
    const list = screen.getByRole("region", { name: "Transactions" });
    const row = (await within(list).findByText("Edit me")).closest("li");
    if (!row) throw new Error("No row for the transaction");
    await user.click(within(row).getByRole("button", { name: /^Edit Food expense/ }));
    const form = screen.getByRole("form", { name: "Edit transaction" });
    const amount = within(form).getByLabelText("Amount (NPR)");

    await user.clear(amount);
    await user.type(amount, "600");
    expect(await within(form).findByText(WARNING)).toBeInTheDocument();

    // The 700 spent includes this 200, so 500 instead makes exactly the 1,000 limit.
    await user.clear(amount);
    await user.type(amount, "500");
    await waitFor(() => {
      expect(within(form).queryByText(/This puts/)).not.toBeInTheDocument();
    });
  });
});
