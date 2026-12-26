import { screen, userEvent } from "@testing-library/react-native";
import { MoneyScreen } from "@/features/money/money-screen";
import { addMonths, formatMonth, monthOf, todayInTimeZone } from "@/lib/dates";
import { makeCategory, makeTransaction, problem, USER } from "@tests/support/api-data";
import { createFakeMoney } from "@tests/support/fake-money";
import { renderScreen } from "@tests/support/render";
import { makeSession } from "@tests/support/session";
import { waitForListUpdates } from "@tests/support/wait";

const THIS_MONTH = monthOf(todayInTimeZone(USER.timeZone));
const LAST_MONTH = addMonths(THIS_MONTH, -1);
const FOOD = makeCategory({ name: "Food" });

/** Intl puts a no-break space after a currency code; tests write a plain one. */
const money = (text: string) => text.replaceAll("NPR ", "NPR\u00a0");

const TRANSACTIONS = [
  makeTransaction({ date: `${LAST_MONTH}-05`, type: "INCOME", amountMinor: 6_000_000 }),
  makeTransaction({
    date: `${LAST_MONTH}-06`,
    categoryId: FOOD.id,
    note: "momo",
    amountMinor: 1_500_000,
  }),
];

async function openTrends(fake: ReturnType<typeof createFakeMoney>) {
  const app = await renderScreen(<MoneyScreen />, { session: makeSession(), answer: fake.answer });
  await screen.findByRole("button", { name: "Add transaction" });
  await userEvent.setup().press(screen.getByRole("radio", { name: "Trends" }));
  return app;
}

afterEach(waitForListUpdates);

describe("money trends", () => {
  it("sums up the last six months: averages, savings, the best month and each month", async () => {
    await openTrends(createFakeMoney({ categories: [FOOD], transactions: TRANSACTIONS }));

    expect(
      await screen.findByLabelText(money("Average income: NPR 10,000.00, per month")),
    ).toBeOnTheScreen();
    expect(
      screen.getByLabelText(money("Average spent: NPR 2,500.00, per month")),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText(money("Savings rate: 75%, NPR 45,000.00 kept"))).toBeOnTheScreen();
    expect(
      screen.getByLabelText(money(`Best month: ${formatMonth(LAST_MONTH)}, NPR 45,000.00 net`)),
    ).toBeOnTheScreen();
    expect(
      screen.getByLabelText(
        money(
          `Income and spending per month. ${formatMonth(LAST_MONTH)}: income NPR 60,000.00, spent NPR 15,000.00`,
        ),
      ),
    ).toBeOnTheScreen();
    expect(screen.getAllByRole("button", { name: /, Income .* Net / })).toHaveLength(6);
    expect(screen.getByLabelText(money("Food, NPR 15,000.00 · 100%"))).toBeOnTheScreen();
    // This month is not over, so it is not called lower.
    expect(screen.getByText(/^So far this month you have spent/)).toBeOnTheScreen();
  });

  it("covers 3 or 12 months instead", async () => {
    const { sent } = await openTrends(createFakeMoney({ transactions: TRANSACTIONS }));
    const user = userEvent.setup();

    await user.press(screen.getByRole("radio", { name: "3 months" }));

    expect(
      await screen.findByLabelText(money("Average income: NPR 20,000.00, per month")),
    ).toBeOnTheScreen();
    await user.press(screen.getByRole("radio", { name: "12 months" }));
    expect(
      await screen.findByLabelText(money("Average income: NPR 5,000.00, per month")),
    ).toBeOnTheScreen();
    const lengths = sent
      .filter(({ path }) => path === "/v1/money/trend")
      .map(({ query }) => query.get("months"));
    expect(lengths).toEqual(["6", "3", "12"]);
  });

  it("shows a month's transactions when it is pressed", async () => {
    await openTrends(createFakeMoney({ categories: [FOOD], transactions: TRANSACTIONS }));

    await userEvent
      .setup()
      .press(
        await screen.findByRole("button", { name: new RegExp(`^${formatMonth(LAST_MONTH)}, `) }),
      );

    expect(screen.getByRole("header", { name: formatMonth(LAST_MONTH) })).toBeOnTheScreen();
    expect(await screen.findByLabelText(/momo/)).toBeOnTheScreen();
  });

  it("says when the months have no money in them", async () => {
    await openTrends(createFakeMoney({}));

    expect(await screen.findByText("No transactions in these months yet.")).toBeOnTheScreen();
  });

  it("says when the trends cannot be loaded", async () => {
    await openTrends(
      createFakeMoney({}, ({ path }) =>
        path === "/v1/money/trend" ? problem(500, "Server error", "Something broke.") : undefined,
      ),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent("Something broke.");
    expect(screen.queryByText("Loading…")).not.toBeOnTheScreen();
  });
});
