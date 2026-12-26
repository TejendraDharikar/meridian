import { fireEvent, screen, userEvent, waitFor } from "@testing-library/react-native";
import { MoneyScreen } from "@/features/money/money-screen";
import { addMonths, formatMonth, monthOf, monthRange, todayInTimeZone } from "@/lib/dates";
import { makeCategory, makeTransaction, problem, USER } from "@tests/support/api-data";
import { createFakeMoney } from "@tests/support/fake-money";
import { renderScreen } from "@tests/support/render";
import { makeSession } from "@tests/support/session";
import { waitForListUpdates } from "@tests/support/wait";

const TODAY = todayInTimeZone(USER.timeZone);
const MONTH = monthOf(TODAY);

/** Intl puts a no-break space after a currency code; tests write a plain one. */
const money = (text: string) => text.replaceAll(" ", " ");

async function renderMoney(fake: ReturnType<typeof createFakeMoney>) {
  const app = await renderScreen(<MoneyScreen />, { session: makeSession(), answer: fake.answer });
  await screen.findByText(formatMonth(MONTH));
  return app;
}

describe("MoneyScreen", () => {
  // The list updates its rows on a timer after new data; let that happen inside act, so it does
  // not land after the test has finished.
  afterEach(waitForListUpdates);

  it("shows the month's income, spending and net", async () => {
    await renderMoney(
      createFakeMoney({
        transactions: [
          makeTransaction({ date: TODAY, type: "INCOME", amountMinor: 5_000_000 }),
          makeTransaction({ date: TODAY, amountMinor: 45_000 }),
        ],
      }),
    );

    expect(await screen.findByLabelText(money("Income NPR 50,000.00"))).toBeOnTheScreen();
    expect(screen.getByLabelText(money("Spent NPR 450.00"))).toBeOnTheScreen();
    expect(screen.getByLabelText(money("Net +NPR 49,550.00"))).toBeOnTheScreen();
    expect(screen.getByText("99% of income saved so far")).toBeOnTheScreen();
  });

  it("lists the month's transactions by day, naming each category", async () => {
    const food = makeCategory({ name: "Food" });
    const { sent } = await renderMoney(
      createFakeMoney({
        categories: [food],
        transactions: [
          makeTransaction({ date: TODAY, categoryId: food.id, note: "momo", amountMinor: 45_000 }),
          makeTransaction({ date: TODAY, type: "INCOME", amountMinor: 100_000 }),
        ],
      }),
    );

    expect(await screen.findByText("Today")).toBeOnTheScreen();
    expect(
      await screen.findByLabelText(money("Food, expense, NPR 450.00, momo")),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText(money("Uncategorised, income, NPR 1,000.00"))).toBeOnTheScreen();
    // One day in the month: the day's net and the month's net are the same figure.
    expect(screen.getAllByText(money("+NPR 550.00"))).toHaveLength(2);
    const list = sent.find((request) => request.path === "/v1/transactions");
    const { first, last } = monthRange(MONTH);
    expect(list?.query.get("from")).toBe(first);
    expect(list?.query.get("to")).toBe(last);
  });

  it("says when the month has no transactions", async () => {
    await renderMoney(createFakeMoney({}));

    expect(await screen.findByText("No transactions this month yet.")).toBeOnTheScreen();
  });

  it("loads the next page near the end of the list", async () => {
    const many = Array.from({ length: 60 }, (_, index) =>
      makeTransaction({ date: TODAY, note: `item ${String(index)}` }),
    );
    const { sent } = await renderMoney(createFakeMoney({ transactions: many }));
    await screen.findByText("Today");

    await fireEvent(screen.getByTestId("transactions"), "endReached");

    await waitFor(() => {
      const pages = sent.filter((request) => request.path === "/v1/transactions");
      expect(pages.map((request) => request.query.get("cursor"))).toEqual([null, "50"]);
    });
  });

  it("says when the month cannot be loaded", async () => {
    await renderMoney(
      createFakeMoney({}, (request) =>
        request.path === "/v1/transactions"
          ? problem(500, "Internal Server Error", "Something went wrong on our side.")
          : undefined,
      ),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong on our side.");
    expect(screen.queryByText("Loading…")).not.toBeOnTheScreen();
  });

  it("steps to other months, without adding there, and back to this month", async () => {
    const lastMonth = addMonths(MONTH, -1);
    await renderMoney(
      createFakeMoney({
        transactions: [
          makeTransaction({ date: TODAY, note: "this month", amountMinor: 10_000 }),
          makeTransaction({ date: `${lastMonth}-15`, note: "last month", amountMinor: 20_000 }),
        ],
      }),
    );
    expect(await screen.findByLabelText(/this month/)).toBeOnTheScreen();
    const user = userEvent.setup();

    await user.press(screen.getByRole("button", { name: "Previous month" }));

    expect(screen.getByRole("header", { name: formatMonth(lastMonth) })).toBeOnTheScreen();
    expect(await screen.findByLabelText(/last month/)).toBeOnTheScreen();
    expect(screen.queryByLabelText(/this month/)).not.toBeOnTheScreen();
    expect(await screen.findByLabelText(money("Spent NPR 200.00"))).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Add transaction" })).not.toBeOnTheScreen();

    await user.press(screen.getByRole("button", { name: "This month" }));

    expect(screen.getByRole("header", { name: formatMonth(MONTH) })).toBeOnTheScreen();
    expect(await screen.findByLabelText(/this month/)).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Add transaction" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "This month" })).not.toBeOnTheScreen();
  });
});
