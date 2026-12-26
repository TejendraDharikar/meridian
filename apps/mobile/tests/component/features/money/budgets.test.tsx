import { screen, userEvent, waitFor } from "@testing-library/react-native";
import { MoneyScreen } from "@/features/money/money-screen";
import { addMonths, monthOf, todayInTimeZone } from "@/lib/dates";
import { answerAlerts } from "@tests/support/alerts";
import { makeCategory, makeTransaction, problem, USER } from "@tests/support/api-data";
import { makeBudget } from "@tests/support/fake-budgets";
import { readFields, type SentRequest } from "@tests/support/fake-fetch";
import { createFakeMoney } from "@tests/support/fake-money";
import { renderScreen } from "@tests/support/render";
import { makeSession } from "@tests/support/session";
import { waitForListUpdates } from "@tests/support/wait";

const TODAY = todayInTimeZone(USER.timeZone);
const FOOD = makeCategory({ name: "Food", kind: "EXPENSE" });
const RENT = makeCategory({ name: "Rent", kind: "EXPENSE" });
const SALARY = makeCategory({ name: "Salary", kind: "INCOME" });
const CATEGORIES = [FOOD, RENT, SALARY];

/** Intl puts a no-break space after a currency code; tests write a plain one. */
const money = (text: string) => text.replaceAll("NPR ", "NPR\u00a0");

const isBudgetWrite = ({ method, path }: SentRequest) =>
  method !== "GET" && path.startsWith("/v1/budgets");

function spent(amountMinor: number, date = TODAY) {
  return makeTransaction({ date, categoryId: FOOD.id, note: "momo", amountMinor });
}

async function renderMoney(fake: ReturnType<typeof createFakeMoney>) {
  const app = await renderScreen(<MoneyScreen />, { session: makeSession(), answer: fake.answer });
  await screen.findByRole("button", { name: "Add transaction" });
  return app;
}

async function openBudgets(fake: ReturnType<typeof createFakeMoney>) {
  const app = await renderMoney(fake);
  await userEvent.setup().press(screen.getByRole("radio", { name: "Budgets" }));
  return app;
}

afterEach(async () => {
  jest.restoreAllMocks();
  await waitForListUpdates();
});

describe("budgets", () => {
  it("shows how much of each limit the month used, in place of the transactions", async () => {
    await openBudgets(
      createFakeMoney({
        categories: CATEGORIES,
        transactions: [spent(850_000)],
        budgets: [
          makeBudget({ categoryId: FOOD.id, amountMinor: 1_000_000 }),
          makeBudget({ categoryId: RENT.id, amountMinor: 2_000_000 }),
        ],
      }),
    );

    expect(
      await screen.findByLabelText(
        money("Food, Near the limit, NPR 8,500.00 of NPR 10,000.00, NPR 1,500.00 left"),
      ),
    ).toBeOnTheScreen();
    expect(
      screen.getByLabelText(money("Rent, On track, NPR 0.00 of NPR 20,000.00, NPR 20,000.00 left")),
    ).toBeOnTheScreen();
    expect(screen.queryByLabelText(/momo/)).not.toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Add transaction" })).not.toBeOnTheScreen();
    // Every expense category has a budget, and income has none.
    expect(screen.queryByRole("button", { name: "Add budget" })).not.toBeOnTheScreen();
  });

  it("measures the limits against the month being looked at", async () => {
    const lastMonth = addMonths(monthOf(TODAY), -1);
    await openBudgets(
      createFakeMoney({
        categories: CATEGORIES,
        transactions: [spent(1_200_000, `${lastMonth}-15`)],
        budgets: [makeBudget({ categoryId: FOOD.id })],
      }),
    );
    expect(await screen.findByLabelText(/^Food, On track/)).toBeOnTheScreen();

    await userEvent.setup().press(screen.getByRole("button", { name: "Previous month" }));

    expect(
      await screen.findByLabelText(
        money("Food, Over budget, NPR 12,000.00 of NPR 10,000.00, NPR 2,000.00 over"),
      ),
    ).toBeOnTheScreen();
  });

  it("adds a budget for an expense category that has none", async () => {
    const { sent } = await openBudgets(
      createFakeMoney({
        categories: CATEGORIES,
        budgets: [makeBudget({ categoryId: RENT.id })],
      }),
    );
    const user = userEvent.setup();

    await user.press(await screen.findByRole("button", { name: "Add budget" }));
    expect(screen.queryByRole("radio", { name: "Rent" })).not.toBeOnTheScreen();
    expect(screen.queryByRole("radio", { name: "Salary" })).not.toBeOnTheScreen();
    await user.press(screen.getByRole("radio", { name: "Food" }));
    await user.type(screen.getByLabelText("Monthly limit (NPR)"), "5,000");
    await user.press(screen.getByRole("button", { name: "Save budget" }));

    expect(await screen.findByLabelText(/^Food, On track/)).toBeOnTheScreen();
    expect(screen.queryByLabelText("Monthly limit (NPR)")).not.toBeOnTheScreen();
    expect(readFields(sent.find(isBudgetWrite)?.body ?? "")).toEqual({
      categoryId: FOOD.id,
      amountMinor: 500_000,
    });
  });

  it("asks for a category and an amount before sending", async () => {
    const { sent } = await openBudgets(createFakeMoney({ categories: CATEGORIES }));
    const user = userEvent.setup();
    expect(await screen.findByText(/^No budgets yet/)).toBeOnTheScreen();

    await user.press(await screen.findByRole("button", { name: "Add budget" }));
    await user.press(screen.getByRole("button", { name: "Save budget" }));

    expect(screen.getByText("Choose a category")).toBeOnTheScreen();
    expect(screen.getByText("Enter an amount above 0 with up to 2 decimals")).toBeOnTheScreen();
    expect(sent.some(isBudgetWrite)).toBe(false);
  });

  it("says so when the category got a budget somewhere else in the meantime", async () => {
    await openBudgets(
      createFakeMoney({ categories: CATEGORIES }, (request) =>
        isBudgetWrite(request) ? problem(409, "Conflict", "Already there.") : undefined,
      ),
    );
    const user = userEvent.setup();

    await user.press(await screen.findByRole("button", { name: "Add budget" }));
    await user.press(screen.getByRole("radio", { name: "Food" }));
    await user.type(screen.getByLabelText("Monthly limit (NPR)"), "5000");
    await user.press(screen.getByRole("button", { name: "Save budget" }));

    expect(await screen.findByText("This category already has a budget")).toBeOnTheScreen();
    expect(screen.getByLabelText("Monthly limit (NPR)")).toHaveDisplayValue("5000");
  });

  it("changes a limit", async () => {
    await openBudgets(
      createFakeMoney({
        categories: CATEGORIES,
        transactions: [spent(850_000)],
        budgets: [makeBudget({ categoryId: FOOD.id })],
      }),
    );
    const user = userEvent.setup();

    await user.press(await screen.findByRole("button", { name: "Edit the Food budget" }));
    const limit = screen.getByLabelText("Monthly limit (NPR)");
    expect(limit).toHaveDisplayValue("10000.00");
    await user.clear(limit);
    await user.type(limit, "8000");
    await user.press(screen.getByRole("button", { name: "Save budget" }));

    expect(await screen.findByLabelText(/^Food, Over budget/)).toBeOnTheScreen();
  });

  it("deletes a budget after asking, and says when that fails", async () => {
    let isRefusing = true;
    const fake = createFakeMoney(
      { categories: CATEGORIES, budgets: [makeBudget({ categoryId: FOOD.id })] },
      (request) =>
        isBudgetWrite(request) && isRefusing
          ? problem(500, "Internal Server Error", "Something went wrong on our side.")
          : undefined,
    );
    await openBudgets(fake);
    const user = userEvent.setup();
    const alert = answerAlerts("Delete", "Delete");

    await user.press(await screen.findByRole("button", { name: "Delete the Food budget" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong on our side.");
    expect(alert).toHaveBeenCalledWith(
      "Delete the Food budget?",
      "Your transactions stay.",
      expect.anything(),
    );

    isRefusing = false;
    await user.press(screen.getByRole("button", { name: "Delete the Food budget" }));

    expect(await screen.findByText(/^No budgets yet/)).toBeOnTheScreen();
    expect(fake.budgets.size).toBe(0);
  });

  it("says when the budgets cannot be loaded", async () => {
    await openBudgets(
      createFakeMoney({}, ({ path }) =>
        path === "/v1/budgets" ? problem(500, "Server error", "Something broke.") : undefined,
      ),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent("Something broke.");
    expect(screen.queryByText("Loading…")).not.toBeOnTheScreen();
  });
});

describe("budget warnings", () => {
  it("names the budgets that need attention above the transactions, and opens them", async () => {
    await renderMoney(
      createFakeMoney({
        categories: CATEGORIES,
        transactions: [spent(1_200_000)],
        budgets: [makeBudget({ categoryId: FOOD.id }), makeBudget({ categoryId: RENT.id })],
      }),
    );

    await userEvent
      .setup()
      .press(await screen.findByRole("button", { name: "Food is over budget" }));

    expect(screen.getByRole("radio", { name: "Budgets", checked: true })).toBeOnTheScreen();
    expect(screen.getByLabelText(/^Food, Over budget/)).toBeOnTheScreen();
  });

  it("warns while typing an expense that would pass its budget, and still saves it", async () => {
    const fake = createFakeMoney({
      categories: CATEGORIES,
      transactions: [spent(950_000)],
      budgets: [makeBudget({ categoryId: FOOD.id })],
    });
    await renderMoney(fake);
    await screen.findByRole("button", { name: "Food is near its limit" });
    const user = userEvent.setup();

    await user.press(screen.getByRole("button", { name: "Add transaction" }));
    await user.press(screen.getByRole("radio", { name: "Food" }));
    await user.type(screen.getByLabelText("Amount (NPR)"), "500");
    expect(screen.queryByRole("alert")).not.toBeOnTheScreen();
    await user.type(screen.getByLabelText("Amount (NPR)"), "0");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      money("This puts Food NPR 4,500.00 over its NPR 10,000.00 budget."),
    );
    await user.press(screen.getByRole("button", { name: "Add" }));

    expect(await screen.findByRole("button", { name: "Food is over budget" })).toBeOnTheScreen();
    await waitFor(() => {
      expect(fake.saved.size).toBe(2);
    });
  });
});
