import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { MonthCharts } from "@/features/money/month-charts";
import { makeCategory, makeTransaction, problem } from "@tests/support/api-data";
import { createFakeMoney } from "@tests/support/fake-money";
import { renderScreen } from "@tests/support/render";
import { makeSession } from "@tests/support/session";
import { waitForListUpdates } from "@tests/support/wait";

const RENT = makeCategory({ name: "Rent" });
const FOOD = makeCategory({ name: "Food" });
const TRANSACTIONS = [
  makeTransaction({ date: "2026-11-02", categoryId: RENT.id, amountMinor: 750_000 }),
  makeTransaction({ date: "2026-11-10", categoryId: FOOD.id, amountMinor: 250_000 }),
  makeTransaction({ date: "2026-11-03", type: "INCOME", amountMinor: 5_000_000 }),
];

/** Intl puts a no-break space after a currency code; tests write a plain one. */
const money = (text: string) => text.replaceAll("NPR ", "NPR\u00a0");

async function renderNovember(fake: ReturnType<typeof createFakeMoney>) {
  return renderScreen(<MonthCharts month="2026-11" today="2026-11-20" />, {
    session: makeSession(),
    answer: fake.answer,
  });
}

describe("MonthCharts", () => {
  it("shows each category's share and each week's income and spending", async () => {
    await renderNovember(createFakeMoney({ categories: [RENT, FOOD], transactions: TRANSACTIONS }));

    expect(await screen.findByLabelText("Share of spending: 10K spent")).toBeOnTheScreen();
    expect(screen.getByLabelText(money("Rent, NPR 7,500.00, 75%"))).toBeOnTheScreen();
    expect(screen.getByLabelText(money("Food, NPR 2,500.00, 25%"))).toBeOnTheScreen();
    expect(
      await screen.findByLabelText(
        money(
          "Income and spending per week. " +
            "2 Nov – 8 Nov: income NPR 50,000.00, spent NPR 7,500.00. " +
            "9 Nov – 15 Nov: income NPR 0.00, spent NPR 2,500.00",
        ),
      ),
    ).toBeOnTheScreen();
  });

  it("says a week's amounts when it is touched", async () => {
    await renderNovember(createFakeMoney({ transactions: TRANSACTIONS }));
    const plot = await screen.findByTestId("Income and spending per week plot");
    // November 2026 touches six weeks, so each is 50 wide.
    await fireEvent(plot, "layout", { nativeEvent: { layout: { width: 300 } } });
    await fireEvent(plot, "responderGrant", { nativeEvent: { locationX: 60 } });

    expect(
      screen.getByText(money("2 Nov – 8 Nov: income NPR 50,000.00, spent NPR 7,500.00")),
    ).toBeOnTheScreen();
  });

  it("shows nothing for a month without money", async () => {
    const fake = createFakeMoney({
      transactions: [makeTransaction({ date: "2026-10-31", amountMinor: 100 })],
    });
    const { sent } = await renderNovember(fake);
    await waitFor(() => {
      expect(sent.map(({ path }) => path)).toContain("/v1/insights");
    });
    await waitForListUpdates();

    expect(screen.queryByText("Where it went")).not.toBeOnTheScreen();
    expect(screen.queryByText("Week by week")).not.toBeOnTheScreen();
  });

  it("says when the charts could not load, and still shows the one that did", async () => {
    const fake = createFakeMoney({ transactions: TRANSACTIONS }, ({ path }) =>
      path === "/v1/insights" ? problem(500, "Server error", "Something broke.") : undefined,
    );
    await renderNovember(fake);

    expect(await screen.findByRole("alert")).toBeOnTheScreen();
    expect(await screen.findByText("Where it went")).toBeOnTheScreen();
    expect(screen.queryByText("Week by week")).not.toBeOnTheScreen();
  });
});
