import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TodayScreen } from "@/features/activities/components/today-screen";
import type { BudgetProgress, RecurringTransaction } from "@/features/money/types";
import { apiUrl } from "@tests/support/api-url";
import { useFakeActivityApi } from "@tests/support/fake-activity-api";
import { makeEntry, makeMetric } from "@tests/support/metric-fixtures";
import { makePlan } from "@tests/support/plan-fixtures";
import { server } from "@tests/support/msw-server";
import { renderWithProviders } from "@tests/support/render-with-providers";

// Today is Saturday 5 December 2026 in Kathmandu.
const TODAY = "2026-12-05";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-05T06:00:00Z"));
});

afterEach(() => {
  vi.useRealTimers();
});

const RENT: RecurringTransaction = {
  id: "0194f0c2-0000-7000-8000-000000000701",
  type: "EXPENSE",
  amountMinor: 2_500_000,
  currency: "NPR",
  categoryId: null,
  note: "Flat rent",
  frequency: "MONTHLY",
  startDate: "2026-09-05",
  endDate: null,
  nextDate: TODAY,
  status: "ACTIVE",
  createdAt: "2026-09-01T00:00:00.000Z",
  updatedAt: "2026-09-01T00:00:00.000Z",
};

const TRANSPORT_OVER: BudgetProgress = {
  id: "0194f0c2-0000-7000-8000-000000000501",
  categoryId: "0194f0c2-0000-7000-8000-000000000102",
  categoryName: "Transport",
  amountMinor: 200_000,
  currency: "NPR",
  spentMinor: 300_000,
  remainingMinor: -100_000,
  status: "OVER",
};

/** The card's sources, over the empty defaults of the activity fake. */
function useAttentionData() {
  const sleep = makeMetric({ name: "Sleep", unit: "hours" });
  const weight = makeMetric({ name: "Weight", unit: "kg" });
  const waist = makeMetric({ name: "Waist", unit: "cm" });
  const puts: { path: string; body: unknown }[] = [];
  server.use(
    http.get(apiUrl("/v1/metrics"), () =>
      HttpResponse.json({ items: [sleep, weight, waist], nextCursor: null }),
    ),
    http.get(apiUrl("/v1/metrics/:metricId/entries"), ({ params }) =>
      HttpResponse.json({
        items:
          params.metricId === waist.id
            ? [makeEntry({ metricId: waist.id, date: "2026-11-20", value: 84 })]
            : params.metricId === sleep.id
              ? [makeEntry({ metricId: sleep.id, date: TODAY, value: 7 })]
              : [
                  // A week ago, which is when weight is asked for again.
                  makeEntry({ metricId: weight.id, date: "2026-11-28", value: 70 }),
                ],
        nextCursor: null,
      }),
    ),
    http.put(apiUrl("/v1/metrics/:metricId/entries/:date"), async ({ request, params }) => {
      const body: unknown = await request.json();
      puts.push({ path: `${String(params.metricId)}/${String(params.date)}`, body });
      return HttpResponse.json(
        makeEntry({ metricId: String(params.metricId), date: String(params.date), value: 70.5 }),
      );
    }),
    http.get(apiUrl("/v1/plans"), () =>
      HttpResponse.json({
        items: [
          makePlan({ title: "Read 4 books", endDate: "2026-12-01", status: "OVERDUE" }),
          makePlan({ title: "Ship v1", endDate: "2026-12-06", status: "IN_PROGRESS" }),
          makePlan({ title: "Far away", endDate: "2027-01-30", status: "IN_PROGRESS" }),
        ],
        nextCursor: null,
      }),
    ),
    http.get(apiUrl("/v1/recurring-transactions"), () => HttpResponse.json({ items: [RENT] })),
    http.get(apiUrl("/v1/budgets"), () =>
      HttpResponse.json({ month: "2026-12", items: [TRANSPORT_OVER] }),
    ),
  );
  return { weight, puts };
}

/** Intl puts a no-break space after the currency code; compare with plain spaces. */
function plainText(element: HTMLElement): string {
  return element.textContent.replace(/\u00a0/g, " ");
}

describe("Needs you today", () => {
  it("gathers what wants attention today from metrics, plans and money", async () => {
    useFakeActivityApi({});
    useAttentionData();

    renderWithProviders(<TodayScreen requestedDate={undefined} />);

    const card = await screen.findByRole("region", { name: "Needs you today" });
    const rows = within(card).getAllByRole("listitem").map(plainText);
    // Sleep is logged today and Waist is measured monthly, so only Weight asks for a value.
    expect(within(card).getByLabelText("Today's Weight")).toBeInTheDocument();
    expect(within(card).queryByLabelText("Today's Sleep")).not.toBeInTheDocument();
    expect(within(card).queryByLabelText("Today's Waist")).not.toBeInTheDocument();
    expect(rows.slice(1)).toEqual([
      "Read 4 books · 4 days overdue",
      "Ship v1 · 1 day left",
      "Flat rent · NPR 25,000.00 due today",
      "Transport · NPR 1,000.00 over budget",
    ]);
    expect(within(card).getByRole("link", { name: "Transport" })).toHaveAttribute(
      "href",
      "/money#budgets",
    );
  });

  it("logs a metric for today right from the card", async () => {
    useFakeActivityApi({});
    const { weight, puts } = useAttentionData();
    renderWithProviders(<TodayScreen requestedDate={undefined} />);
    const user = userEvent.setup();

    const card = await screen.findByRole("region", { name: "Needs you today" });
    await user.type(within(card).getByLabelText("Today's Weight"), "70.5");
    await user.click(within(card).getByRole("button", { name: "Log" }));

    await waitFor(() => {
      expect(puts).toEqual([{ path: `${weight.id}/${TODAY}`, body: { value: 70.5 } }]);
    });
  });

  it("stays hidden when nothing needs attention", async () => {
    useFakeActivityApi({});
    renderWithProviders(<TodayScreen requestedDate={undefined} />);

    expect(await screen.findByText(/Nothing planned for this day yet/)).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Needs you today" })).not.toBeInTheDocument();
  });

  it("is not shown on another day", async () => {
    useFakeActivityApi({});
    useAttentionData();
    renderWithProviders(<TodayScreen requestedDate="2026-12-04" />);

    expect(await screen.findByText(/Nothing planned for this day yet/)).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Needs you today" })).not.toBeInTheDocument();
  });
});
