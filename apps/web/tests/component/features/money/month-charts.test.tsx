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
import { renderWithProviders } from "@tests/support/render-with-providers";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-11-20T06:00:00Z"));
});

afterEach(() => {
  vi.useRealTimers();
});

function renderNovember() {
  renderWithProviders(<MoneyScreen requestedMonth={TEST_MONTH} requestedView={undefined} />);
}

/** Intl puts a no-break space after the currency code; compare with plain spaces. */
function plainText(element: HTMLElement): string {
  return element.textContent.replace(/\u00a0/g, " ");
}

describe("Month charts", () => {
  it("shows each category's share of the spending and each week's money", async () => {
    useFakeMoneyApi({
      categories: [FOOD, RENT, SALARY],
      transactions: [
        makeTransaction({ categoryId: RENT.id, amountMinor: 750_000, date: "2026-11-02" }),
        makeTransaction({ categoryId: FOOD.id, amountMinor: 250_000, date: "2026-11-10" }),
        makeTransaction({
          type: "INCOME",
          categoryId: SALARY.id,
          amountMinor: 5_000_000,
          date: "2026-11-03",
        }),
      ],
    });
    renderNovember();

    const share = await screen.findByRole("region", { name: "Where it went" });
    expect(
      await within(share).findByRole("img", { name: "Share of spending: Rent 75%, Food 25%" }),
    ).toBeInTheDocument();
    const rows = within(share).getAllByRole("listitem").map(plainText);
    expect(rows).toEqual(["RentNPR 7,500.0075%", "FoodNPR 2,500.0025%"]);

    const weeks = await screen.findByRole("region", { name: "Week by week" });
    const table = await within(weeks).findByRole("table", { name: "Income and spending per week" });
    const cells = within(table).getAllByRole("row").map(plainText);
    expect(cells).toContain("2 Nov – 8 NovNPR 50,000.00NPR 7,500.00");
    expect(cells).toContain("9 Nov – 15 NovNPR 0.00NPR 2,500.00");
    expect(cells).toContain("23 Nov – 29 Nov——");
  });

  it("puts a slice's own amount in the middle while it is pointed at", async () => {
    useFakeMoneyApi({
      categories: [FOOD, RENT],
      transactions: [
        makeTransaction({ categoryId: RENT.id, amountMinor: 750_000 }),
        makeTransaction({ categoryId: FOOD.id, amountMinor: 250_000 }),
      ],
    });
    renderNovember();
    const share = await screen.findByRole("region", { name: "Where it went" });
    expect(await within(share).findByText("spent")).toBeInTheDocument();

    const [, food] = within(share).getAllByRole("listitem");
    if (!food) throw new Error("Food has no legend row");
    await userEvent.hover(food);
    expect(within(share).queryByText("spent")).not.toBeInTheDocument();
    expect(within(share).getAllByText("Food")).toHaveLength(2);
  });

  it("follows a transaction that is deleted, and goes away with the last one", async () => {
    useFakeMoneyApi({ transactions: [makeTransaction({ note: "Lunch" })] });
    renderNovember();
    await screen.findByRole("img", { name: /^Income and spending per week/ });

    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: /^Delete ./ }));
    await user.click(await screen.findByRole("button", { name: /^(Yes, delete|Delete)$/ }));

    await waitFor(() => {
      expect(screen.queryByRole("region", { name: "Week by week" })).not.toBeInTheDocument();
    });
    expect(screen.queryByRole("region", { name: "Where it went" })).not.toBeInTheDocument();
  });

  it("offers to load the weeks again when they fail, and still shows the rest", async () => {
    useFakeMoneyApi({ transactions: [makeTransaction()] });
    let isDown = true;
    server.use(
      http.get(apiUrl("/v1/insights"), () =>
        isDown
          ? HttpResponse.json(problem(500, "Oops"), { status: 500, headers: PROBLEM_HEADERS })
          : undefined,
      ),
    );
    renderNovember();
    const weeks = await screen.findByRole("region", { name: "Week by week" });
    expect(await within(weeks).findByText(/^We could not load your weeks/)).toBeInTheDocument();
    expect(await screen.findByRole("region", { name: "Where it went" })).toBeInTheDocument();

    isDown = false;
    await userEvent.click(within(weeks).getByRole("button", { name: /again/i }));
    expect(
      await screen.findByRole("img", { name: /^Income and spending per week/ }),
    ).toBeInTheDocument();
  });
});
