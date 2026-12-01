import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MoneyScreen } from "@/features/money/components/money-screen";
import { apiUrl } from "@tests/support/api-url";
import { useFakeMoneyApi } from "@tests/support/fake-money-api";
import { problem, PROBLEM_HEADERS } from "@tests/support/fixtures";
import { FOOD, makeTransaction, RENT, SALARY, TEST_MONTH } from "@tests/support/money-fixtures";
import { server } from "@tests/support/msw-server";
import { routerMock } from "@tests/support/next-navigation-mock";
import { renderWithProviders } from "@tests/support/render-with-providers";

// This month is December 2026, so November (TEST_MONTH) is a finished month.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-05T06:00:00Z"));
});

afterEach(() => {
  vi.useRealTimers();
});

/** Intl puts a no-break space after the currency code; compare with plain spaces. */
function plainText(element: HTMLElement): string {
  return element.textContent.replace(/\u00a0/g, " ");
}

async function renderTrends(requestedMonth = TEST_MONTH) {
  renderWithProviders(<MoneyScreen requestedMonth={requestedMonth} requestedView="trends" />);
  return screen.findByRole("region", { name: "Trends" });
}

const TRANSACTIONS = [
  makeTransaction({
    type: "INCOME",
    amountMinor: 600_000,
    date: "2026-10-01",
    categoryId: SALARY.id,
  }),
  makeTransaction({ amountMinor: 300_000, date: "2026-10-02", categoryId: RENT.id }),
  makeTransaction({
    type: "INCOME",
    amountMinor: 600_000,
    date: "2026-11-01",
    categoryId: SALARY.id,
  }),
  makeTransaction({ amountMinor: 300_000, date: "2026-11-02", categoryId: RENT.id }),
  makeTransaction({ amountMinor: 100_000, date: "2026-11-09", categoryId: FOOD.id }),
];

describe("Trends", () => {
  it("summarises the last six months: averages, savings rate, best month and the change", async () => {
    useFakeMoneyApi({ categories: [FOOD, RENT, SALARY], transactions: TRANSACTIONS });

    const section = await renderTrends();

    await waitFor(() => {
      expect(plainText(section)).toContain("Average incomeNPR 2,000.00per month");
    });
    expect(plainText(section)).toContain("Average spentNPR 1,166.67per month");
    // 12,000 in, 7,000 out: 5,000 kept is 42%.
    expect(plainText(section)).toContain("Savings rate42%NPR 5,000.00 kept");
    expect(plainText(section)).toContain("Best monthOctober 2026NPR 3,000.00 net");
    expect(plainText(section)).toContain("You spent NPR 1,000.00 more than in October 2026.");
  });

  it("gives every month a button that names its figures and opens that month", async () => {
    useFakeMoneyApi({ categories: [FOOD, RENT, SALARY], transactions: TRANSACTIONS });
    const section = await renderTrends();
    const user = userEvent.setup();

    const months = await within(section).findAllByRole("button", { name: /Open this month$/ });
    expect(months).toHaveLength(6);
    const october = within(section).getByRole("button", { name: /^October 2026/ });
    expect(october.getAttribute("aria-label")?.replace(/\u00a0/g, " ")).toBe(
      "October 2026: income NPR 6,000.00, spent NPR 3,000.00, net NPR 3,000.00. Open this month",
    );

    await user.click(october);
    expect(routerMock.push).toHaveBeenCalledWith("/money?month=2026-10");
  });

  it("switches the period to 3 or 12 months", async () => {
    useFakeMoneyApi({ categories: [FOOD, RENT, SALARY], transactions: TRANSACTIONS });
    const section = await renderTrends();
    const user = userEvent.setup();
    await within(section).findAllByRole("button", { name: /Open this month$/ });

    await user.click(within(section).getByRole("radio", { name: "3 months" }));
    await waitFor(() => {
      expect(within(section).getAllByRole("button", { name: /Open this month$/ })).toHaveLength(3);
    });

    await user.click(within(section).getByRole("radio", { name: "12 months" }));
    await waitFor(() => {
      expect(within(section).getAllByRole("button", { name: /Open this month$/ })).toHaveLength(12);
    });
  });

  it("lists the top categories with their share of spending and offers a table", async () => {
    useFakeMoneyApi({ categories: [FOOD, RENT, SALARY], transactions: TRANSACTIONS });
    const section = await renderTrends();
    const user = userEvent.setup();

    const top = await within(section).findByRole("list", { name: "Top spending categories" });
    expect(within(top).getAllByRole("listitem").map(plainText)).toEqual([
      "RentNPR 6,000.00 · 86%",
      "FoodNPR 1,000.00 · 14%",
    ]);

    await user.click(within(section).getByText("Show as a table"));
    const table = within(section).getByRole("table", { name: "Income, spending and net by month" });
    expect(plainText(within(table).getByRole("row", { name: /^November 2026/ }))).toBe(
      "November 2026NPR 6,000.00NPR 4,000.00NPR 2,000.00",
    );
    expect(plainText(within(table).getByRole("row", { name: /^Total/ }))).toBe(
      "TotalNPR 12,000.00NPR 7,000.00NPR 5,000.00",
    );
  });

  it("reports this month so far instead of calling it lower than last month", async () => {
    useFakeMoneyApi({
      transactions: [
        makeTransaction({ amountMinor: 50_000, date: "2026-11-10" }),
        makeTransaction({ amountMinor: 10_000, date: "2026-12-02" }),
      ],
    });

    const section = await renderTrends("2026-12");

    await waitFor(() => {
      expect(plainText(section)).toContain(
        "So far this month you have spent NPR 100.00. In November 2026 you spent NPR 500.00.",
      );
    });
  });

  it("shows an empty state and a retry", async () => {
    useFakeMoneyApi({});
    server.use(
      http.get(
        apiUrl("/v1/money/trend"),
        () =>
          HttpResponse.json(problem(500, "Internal Server Error"), {
            status: 500,
            headers: PROBLEM_HEADERS,
          }),
        { once: true },
      ),
    );
    const section = await renderTrends();

    expect(await within(section).findByText(/could not load your trends/)).toBeInTheDocument();
    await userEvent.setup().click(within(section).getByRole("button", { name: "Try again" }));

    expect(
      await within(section).findByText("No transactions in these months yet."),
    ).toBeInTheDocument();
  });
});
