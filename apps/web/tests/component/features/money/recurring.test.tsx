import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MoneyScreen } from "@/features/money/components/money-screen";
import type { RecurringTransaction } from "@/features/money/types";
import { apiUrl } from "@tests/support/api-url";
import { useFakeMoneyApi } from "@tests/support/fake-money-api";
import { problem, PROBLEM_HEADERS } from "@tests/support/fixtures";
import { FOOD, RENT, TEST_MONTH } from "@tests/support/money-fixtures";
import { server } from "@tests/support/msw-server";
import { renderWithProviders } from "@tests/support/render-with-providers";

const RULE_ID = "0194f0c2-0000-7000-8000-000000000799";

// Today is Friday 20 November 2026 in Kathmandu.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-11-20T06:00:00Z"));
});

afterEach(() => {
  vi.useRealTimers();
});

function makeRule(overrides: Partial<RecurringTransaction> = {}): RecurringTransaction {
  return {
    id: RULE_ID,
    type: "EXPENSE",
    amountMinor: 2_500_000,
    currency: "NPR",
    categoryId: RENT.id,
    note: "Flat rent",
    frequency: "MONTHLY",
    startDate: "2026-09-01",
    endDate: null,
    nextDate: "2026-12-01",
    status: "ACTIVE",
    createdAt: "2026-09-01T00:00:00.000Z",
    updatedAt: "2026-09-01T00:00:00.000Z",
    ...overrides,
  };
}

/** Intl puts a no-break space after the currency code; compare with plain spaces. */
function plainText(element: HTMLElement): string {
  return element.textContent.replace(/\u00a0/g, " ");
}

/** The rules are folded into one line until shown. */
async function showRules(section: HTMLElement) {
  await userEvent.setup().click(await within(section).findByRole("button", { name: "Show" }));
}

async function renderRepeating() {
  renderWithProviders(<MoneyScreen requestedMonth={TEST_MONTH} requestedView={undefined} />);
  return screen.findByRole("region", { name: "Repeating" });
}

describe("Repeating transactions", () => {
  it("lists each rule with its amount, category, schedule and next date", async () => {
    useFakeMoneyApi({ categories: [RENT], rules: [makeRule()] });

    const section = await renderRepeating();
    await showRules(section);

    const row = await within(section).findByRole("listitem");
    expect(plainText(row)).toContain("−NPR 25,000.00");
    expect(plainText(row)).toContain("Next: Tue 1 Dec");
    expect(plainText(row)).toContain("Rent·Monthly on the 1st");
    expect(plainText(row)).toContain("Flat rent");
  });

  it("records repeats due when Money opens and tags them in the list", async () => {
    useFakeMoneyApi({ categories: [RENT], rules: [makeRule({ nextDate: "2026-11-01" })] });

    await renderRepeating();

    const list = screen.getByRole("region", { name: "Transactions" });
    expect(await within(list).findByText("Repeats monthly")).toBeInTheDocument();
    expect(within(list).getByText("Flat rent")).toBeInTheDocument();
  });

  it("adds a rule from a past date and fills in its repeats", async () => {
    const api = useFakeMoneyApi({ categories: [FOOD, RENT] });
    const section = await renderRepeating();
    const user = userEvent.setup();

    await user.click(
      await within(section).findByRole("button", { name: "Add a repeating transaction" }),
    );
    const form = within(section).getByRole("form", { name: "Add a repeating transaction" });
    await user.type(within(form).getByLabelText("Amount (NPR)"), "25,000");
    await waitFor(() => {
      expect(within(form).getByRole("option", { name: "Rent" })).toBeInTheDocument();
    });
    await user.selectOptions(within(form).getByLabelText("Category"), RENT.id);
    await user.type(within(form).getByLabelText("Note (optional)"), "Flat rent");
    const firstDate = within(form).getByLabelText("First date");
    expect(firstDate).toHaveValue("2026-11-20");
    await user.clear(firstDate);
    await user.type(firstDate, "2026-10-01");
    await user.click(within(form).getByRole("button", { name: "Add repeating transaction" }));

    const list = screen.getByRole("region", { name: "Transactions" });
    expect(await within(list).findAllByText("Repeats monthly")).toHaveLength(1);
    expect(api.requests).toContainEqual({
      method: "POST",
      path: "/v1/recurring-transactions",
      body: {
        type: "EXPENSE",
        amountMinor: 2_500_000,
        frequency: "MONTHLY",
        startDate: "2026-10-01",
        categoryId: RENT.id,
        note: "Flat rent",
      },
    });
  });

  it("refuses a last date before the first", async () => {
    const api = useFakeMoneyApi({});
    const section = await renderRepeating();
    const user = userEvent.setup();

    await user.click(
      await within(section).findByRole("button", { name: "Add a repeating transaction" }),
    );
    const form = within(section).getByRole("form", { name: "Add a repeating transaction" });
    await user.type(within(form).getByLabelText("Amount (NPR)"), "100");
    await user.type(within(form).getByLabelText("Last date (optional)"), "2026-11-01");
    await user.click(within(form).getByRole("button", { name: "Add repeating transaction" }));

    expect(await within(form).findByText("The end can't be before the start")).toBeInTheDocument();
    expect(api.requests).toEqual([]);
  });

  it("changes a rule's amount without changing its schedule", async () => {
    const api = useFakeMoneyApi({ categories: [RENT], rules: [makeRule()] });
    const section = await renderRepeating();
    const user = userEvent.setup();

    await showRules(section);
    await user.click(await within(section).findByRole("button", { name: "Edit Flat rent" }));
    const form = within(section).getByRole("form", { name: "Edit repeating transaction" });
    expect(within(form).queryByLabelText("Repeats")).not.toBeInTheDocument();
    expect(
      within(form).getByText(/Monthly on the 1st, since Tuesday, 1 September 2026/),
    ).toBeInTheDocument();
    const amount = within(form).getByLabelText("Amount (NPR)");
    await user.clear(amount);
    await user.type(amount, "27000");
    await user.click(within(form).getByRole("button", { name: "Save changes" }));

    await waitFor(() => {
      expect(api.requests).toContainEqual({
        method: "PATCH",
        path: `/v1/recurring-transactions/${RULE_ID}`,
        body: {
          type: "EXPENSE",
          amountMinor: 2_700_000,
          categoryId: RENT.id,
          note: "Flat rent",
          endDate: null,
        },
      });
    });
  });

  it("pauses and resumes a rule", async () => {
    useFakeMoneyApi({ categories: [RENT], rules: [makeRule()] });
    const section = await renderRepeating();
    const user = userEvent.setup();

    await showRules(section);
    await user.click(await within(section).findByRole("button", { name: "Pause Flat rent" }));
    expect(await within(section).findByText("Paused")).toBeInTheDocument();

    await user.click(within(section).getByRole("button", { name: "Resume Flat rent" }));
    expect(await within(section).findByText("Next: Tue 1 Dec")).toBeInTheDocument();
  });

  it("stops a rule after confirming, saying recorded transactions stay", async () => {
    useFakeMoneyApi({ categories: [RENT], rules: [makeRule()] });
    const section = await renderRepeating();
    const user = userEvent.setup();

    await showRules(section);
    await user.click(await within(section).findByRole("button", { name: "Delete Flat rent" }));
    expect(within(section).getByText(/Transactions already recorded stay/)).toBeInTheDocument();
    await user.click(within(section).getByRole("button", { name: "Delete" }));

    expect(await within(section).findByText(/Nothing repeats yet/)).toBeInTheDocument();
  });

  it("offers a retry when the rules cannot load", async () => {
    useFakeMoneyApi({ categories: [RENT], rules: [makeRule()] });
    server.use(
      http.get(
        apiUrl("/v1/recurring-transactions"),
        () =>
          HttpResponse.json(problem(500, "Internal Server Error"), {
            status: 500,
            headers: PROBLEM_HEADERS,
          }),
        { once: true },
      ),
    );
    const section = await renderRepeating();

    expect(
      await within(section).findByText(/could not load your repeating transactions/),
    ).toBeInTheDocument();
    await userEvent.setup().click(within(section).getByRole("button", { name: "Try again" }));

    expect(await within(section).findByText("Flat rent")).toBeInTheDocument();
  });

  it("folds the rules into one line that names the next repeat, until shown", async () => {
    useFakeMoneyApi({
      categories: [RENT],
      rules: [makeRule(), makeRule({ id: "paused", status: "PAUSED", nextDate: "2026-11-25" })],
    });
    const section = await renderRepeating();
    const user = userEvent.setup();

    const toggle = await within(section).findByRole("button", { name: "Show" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(within(section).getByText("2 repeating").parentElement).toHaveTextContent(
      "2 repeating · Next: Tue 1 Dec for Flat rent",
    );
    expect(within(section).queryByRole("listitem")).not.toBeInTheDocument();

    await user.click(toggle);

    expect(within(section).getByRole("button", { name: "Hide" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    expect(within(section).getAllByRole("listitem")).toHaveLength(2);
    // Open, the rows name their own next dates, so the line no longer repeats it.
    expect(within(section).getByText("2 repeating").parentElement).toHaveTextContent(
      /^2 repeating$/,
    );
  });
});
