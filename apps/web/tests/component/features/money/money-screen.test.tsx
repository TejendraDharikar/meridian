import { onlineManager } from "@tanstack/react-query";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MoneyScreen } from "@/features/money/components/money-screen";
import { apiUrl } from "@tests/support/api-url";
import { ANY_CLIENT_ID } from "@tests/support/client-id";
import { useFakeMoneyApi } from "@tests/support/fake-money-api";
import { problem, PROBLEM_HEADERS } from "@tests/support/fixtures";
import { FOOD, makeTransaction, RENT, SALARY, TEST_MONTH } from "@tests/support/money-fixtures";
import { server } from "@tests/support/msw-server";
import { routerMock } from "@tests/support/next-navigation-mock";
import { renderWithProviders } from "@tests/support/render-with-providers";

// Pin the clock (Date only, so user-event timers stay real): this month is December 2026.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-05T06:00:00Z"));
});

afterEach(() => {
  vi.useRealTimers();
});

function renderMonth(requestedMonth: string | undefined = TEST_MONTH) {
  return renderWithProviders(
    <MoneyScreen requestedMonth={requestedMonth} requestedView={undefined} />,
  );
}

/** Intl puts a no-break space after the currency code; compare with plain spaces. */
function plainText(element: HTMLElement): string {
  return element.textContent.replace(/\u00a0/g, " ");
}

function serverError() {
  return HttpResponse.json(problem(500, "Internal Server Error"), {
    status: 500,
    headers: PROBLEM_HEADERS,
  });
}

describe("MoneyScreen", () => {
  it("shows the month's totals in the account currency and lists other currencies", async () => {
    useFakeMoneyApi({
      categories: [FOOD, SALARY],
      transactions: [
        makeTransaction({ type: "INCOME", amountMinor: 10_000_000, categoryId: SALARY.id }),
        makeTransaction({ amountMinor: 125_050, categoryId: FOOD.id }),
        makeTransaction({ amountMinor: 2_000, currency: "USD" }),
        makeTransaction({ amountMinor: 99_999, date: "2026-10-31" }),
      ],
    });

    renderMonth();

    const hero = await screen.findByRole("region", { name: "Month totals" });
    expect(within(hero).getByRole("heading", { name: "November 2026" })).toBeInTheDocument();
    // waitFor, not findBy: the count-up swaps its spans once it settles.
    await waitFor(() => {
      expect(within(hero).getByText("NPR 100,000.00")).toBeInTheDocument();
    });
    expect(within(hero).getByText("NPR 1,250.50")).toBeInTheDocument();
    expect(within(hero).getByText("NPR 98,749.50")).toBeInTheDocument();
    expect(within(hero).getByText("99% of income saved")).toBeInTheDocument();
    expect(within(hero).getByText(/USD: income \$0\.00, spent \$20\.00/)).toBeInTheDocument();
  });

  it("shows spending by category, largest first, with uncategorised spending", async () => {
    useFakeMoneyApi({
      categories: [FOOD, RENT],
      transactions: [
        makeTransaction({ amountMinor: 20_000, categoryId: FOOD.id }),
        makeTransaction({ amountMinor: 800_000, categoryId: RENT.id }),
        makeTransaction({ amountMinor: 5_000 }),
      ],
    });

    renderMonth();

    const spending = await screen.findByRole("region", { name: "Spending by category" });
    const rows = await within(spending).findAllByRole("listitem");
    expect(rows.map(plainText)).toEqual([
      "RentNPR 8,000.00Set budget",
      "FoodNPR 200.00Set budget",
      "UncategorisedNPR 50.00",
    ]);
  });

  it("shows empty states for a month with no transactions", async () => {
    useFakeMoneyApi({});

    renderMonth();

    expect(await screen.findByText("No spending recorded this month.")).toBeInTheDocument();
    expect(await screen.findByText(/No transactions this month/)).toBeInTheDocument();
  });

  it("loads more transactions a page at a time", async () => {
    useFakeMoneyApi({
      transactions: Array.from({ length: 25 }, (_, index) =>
        makeTransaction({
          note: `Item ${String(index + 1)}`,
          date: `2026-11-${String(index + 1).padStart(2, "0")}`,
        }),
      ),
    });
    renderMonth();
    const list = await screen.findByRole("region", { name: "Transactions" });

    expect(await within(list).findByText("Item 25")).toBeInTheDocument();
    expect(within(list).queryByText("Item 1")).not.toBeInTheDocument();
    await userEvent.setup().click(within(list).getByRole("button", { name: "Load more" }));

    expect(await within(list).findByText("Item 1")).toBeInTheDocument();
    expect(within(list).queryByRole("button", { name: "Load more" })).not.toBeInTheDocument();
  });

  it("shows errors with retries when the lists cannot load", async () => {
    useFakeMoneyApi({ transactions: [makeTransaction({ note: "Lunch" })] });
    server.use(
      http.get(apiUrl("/v1/transactions"), serverError, { once: true }),
      http.get(apiUrl("/v1/money/spend-by-category"), serverError, { once: true }),
    );
    renderMonth();

    expect(await screen.findByText(/could not load your transactions/)).toBeInTheDocument();
    expect(screen.getByText(/could not load your spending/)).toBeInTheDocument();
    const list = screen.getByRole("region", { name: "Transactions" });
    await userEvent.setup().click(within(list).getByRole("button", { name: "Try again" }));

    expect(await within(list).findByText("Lunch")).toBeInTheDocument();
  });

  it("moves between months through the URL, with plain /money for this month", async () => {
    useFakeMoneyApi({});
    renderMonth();
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: "Previous month" }));
    await user.click(screen.getByRole("button", { name: "Next month" }));
    await user.click(screen.getByRole("button", { name: "This month" }));

    expect(routerMock.push.mock.calls).toEqual([["/money?month=2026-10"], ["/money"], ["/money"]]);
  });

  it("opens on this month when no valid month is asked for", async () => {
    useFakeMoneyApi({});

    renderMonth("2026-13");

    expect(await screen.findByRole("heading", { name: "December 2026" })).toBeInTheDocument();
    expect(screen.getByText("This month")).toBeInTheDocument();
  });

  it("opens the form from New transaction, with the cursor in the quick line, and Cancel closes it", async () => {
    useFakeMoneyApi({ categories: [FOOD] });
    renderMonth();
    const user = userEvent.setup();
    expect(screen.queryByRole("form", { name: "Add a transaction" })).not.toBeInTheDocument();

    await user.click(await screen.findByRole("button", { name: "New transaction" }));
    const form = screen.getByRole("form", { name: "Add a transaction" });
    expect(screen.getByLabelText("Type it in one line")).toHaveFocus();

    await user.click(within(form).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("form", { name: "Add a transaction" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "New transaction" })).toBeInTheDocument();
  });

  it("quick add gives a note the category it has in the list", async () => {
    useFakeMoneyApi({
      categories: [FOOD],
      transactions: [makeTransaction({ note: "Momo", categoryId: FOOD.id })],
    });
    renderMonth();
    const user = userEvent.setup();
    await screen.findByText("Momo");
    await user.click(screen.getByRole("button", { name: "New transaction" }));

    await user.type(screen.getByLabelText("Type it in one line"), "300 momo{Enter}");

    const form = screen.getByRole("form", { name: "Add a transaction" });
    expect(within(form).getByLabelText("Category")).toHaveDisplayValue("Food");
  });

  it("adds a transaction, closes the form and refreshes the totals and list", async () => {
    useFakeMoneyApi({ categories: [FOOD] });
    renderMonth();
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "New transaction" }));
    const form = screen.getByRole("form", { name: "Add a transaction" });

    await user.type(within(form).getByLabelText("Amount (NPR)"), "1,250.50");
    await user.click(within(form).getByRole("button", { name: "Add transaction" }));

    const list = screen.getByRole("region", { name: "Transactions" });
    // Only the row: a day with one transaction does not repeat it as the day's net.
    expect(await within(list).findAllByText("−NPR 1,250.50")).toHaveLength(1);
    await waitFor(() => {
      expect(
        within(screen.getByRole("region", { name: "Month totals" })).getAllByText("NPR 1,250.50"),
      ).not.toHaveLength(0);
    });
    expect(screen.queryByRole("form", { name: "Add a transaction" })).not.toBeInTheDocument();
  });

  it("offers a retry in the hero when the month's totals fail to load", async () => {
    useFakeMoneyApi({ transactions: [] });
    server.use(
      http.get(
        apiUrl("/v1/money/summary"),
        () =>
          HttpResponse.json(problem(500, "Internal Server Error"), {
            status: 500,
            headers: PROBLEM_HEADERS,
          }),
        { once: true },
      ),
    );
    renderMonth();

    expect(await screen.findByText(/could not load this month's totals/)).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByText("Spent")).toBeInTheDocument();
    expect(screen.queryByText(/could not load this month's totals/)).toBeNull();
  });

  it("shows a day's net only when the day has more than one transaction", async () => {
    useFakeMoneyApi({
      transactions: [
        makeTransaction({ amountMinor: 10_000, date: "2026-11-15" }),
        makeTransaction({ type: "INCOME", amountMinor: 50_000, date: "2026-11-15" }),
        makeTransaction({ amountMinor: 7_000, date: "2026-11-10" }),
      ],
    });
    renderMonth();
    const list = await screen.findByRole("region", { name: "Transactions" });

    const busyDay = await within(list).findByRole("region", { name: "Sun 15 Nov" });
    expect(plainText(busyDay)).toContain("Net +NPR 400.00");
    const quietDay = within(list).getByRole("region", { name: "Tue 10 Nov" });
    expect(plainText(quietDay)).not.toContain("Net");
  });

  it("switches between the month and trends views through links that keep the month", async () => {
    useFakeMoneyApi({});
    renderMonth();

    const tabs = await screen.findByRole("navigation", { name: "Money views" });
    expect(within(tabs).getByRole("link", { name: "Month" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(within(tabs).getByRole("link", { name: "Trends" })).toHaveAttribute(
      "href",
      "/money?month=2026-11&view=trends",
    );
    expect(screen.queryByRole("region", { name: "Trends" })).not.toBeInTheDocument();
  });

  it("shows only the month arrows and the trend in the trends view", async () => {
    useFakeMoneyApi({});
    renderWithProviders(<MoneyScreen requestedMonth={TEST_MONTH} requestedView="trends" />);

    expect(await screen.findByRole("region", { name: "Trends" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Month" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Month totals" })).not.toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Transactions" })).not.toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", { name: "Previous month" }));
    expect(routerMock.push).toHaveBeenCalledWith("/money?month=2026-10&view=trends");
  });
});

describe("MoneyScreen offline (ADR 0025, step 4)", () => {
  it("lists a transaction added offline as waiting, and sends it once online", async () => {
    const lunch = makeTransaction({ amountMinor: 50_000, categoryId: FOOD.id, note: "Lunch" });
    const api = useFakeMoneyApi({ categories: [FOOD], transactions: [lunch] });
    renderMonth();
    const user = userEvent.setup();
    const list = await screen.findByRole("region", { name: "Transactions" });
    await within(list).findByText("Lunch");
    act(() => {
      onlineManager.setOnline(false);
    });

    await user.click(screen.getByRole("button", { name: "New transaction" }));
    const form = screen.getByRole("form", { name: "Add a transaction" });
    await user.type(within(form).getByLabelText("Amount (NPR)"), "450");
    await user.click(within(form).getByRole("button", { name: "Add transaction" }));
    await user.click(within(list).getByRole("button", { name: /^Delete Food expense/ }));
    await user.click(screen.getByRole("button", { name: "Delete" }));

    expect(screen.queryByRole("form", { name: "Add a transaction" })).not.toBeInTheDocument();
    expect(within(list).getByText("−NPR 450.00")).toBeInTheDocument();
    expect(within(list).getByText("Waiting to send")).toBeInTheDocument();
    expect(within(list).queryByText("Lunch")).not.toBeInTheDocument();
    expect(api.requests.filter((request) => request.method !== "GET")).toEqual([]);

    act(() => {
      onlineManager.setOnline(true);
    });

    // In the order they were made, one at a time.
    await waitFor(() => {
      expect(api.requests.map((request) => `${request.method} ${request.path}`)).toEqual([
        "POST /v1/transactions",
        `DELETE /v1/transactions/${lunch.id}`,
      ]);
    });
    await waitFor(() => {
      expect(within(list).queryByText("Waiting to send")).not.toBeInTheDocument();
    });
    expect(api.requests[0]?.body).toMatchObject({ id: ANY_CLIENT_ID, amountMinor: 45_000 });
    expect(within(list).getByText("−NPR 450.00")).toBeInTheDocument();
    expect(within(list).queryByText("Lunch")).not.toBeInTheDocument();
  });
});
