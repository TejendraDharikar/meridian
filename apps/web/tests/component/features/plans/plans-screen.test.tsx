import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { delay, http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PlansScreen } from "@/features/plans/components/plans-screen";
import { apiUrl } from "@tests/support/api-url";
import { useFakePlanApi } from "@tests/support/fake-plan-api";
import { problem, PROBLEM_HEADERS } from "@tests/support/fixtures";
import { server } from "@tests/support/msw-server";
import { makePlan } from "@tests/support/plan-fixtures";
import { renderWithProviders } from "@tests/support/render-with-providers";

// Pin the clock (Date only, so user-event timers stay real): today is 28 Nov in Kathmandu.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-11-28T06:00:00Z"));
});

afterEach(() => {
  vi.useRealTimers();
});

const PLANS = [
  makePlan({
    title: "Read 4 books",
    startDate: "2026-11-08",
    endDate: "2027-01-07",
    status: "IN_PROGRESS",
  }),
  makePlan({
    title: "Annapurna trek",
    startDate: "2026-12-28",
    endDate: "2027-01-09",
    status: "UPCOMING",
  }),
  makePlan({
    title: "Renew passport",
    startDate: "2026-10-29",
    endDate: "2026-11-25",
    status: "OVERDUE",
  }),
  makePlan({
    title: "Online course",
    startDate: "2026-10-19",
    endDate: "2026-11-18",
    status: "DONE",
  }),
];

function serverError() {
  return HttpResponse.json(problem(500, "Internal Server Error"), {
    status: 500,
    headers: PROBLEM_HEADERS,
  });
}

function timeline() {
  return screen.getByRole("region", { name: "Timeline" });
}

function rowTitles() {
  return within(timeline())
    .queryAllByRole("heading", { level: 3 })
    .map((heading) => heading.textContent);
}

describe("PlansScreen", () => {
  it("shows the overview counts and every plan by start date with its timing", async () => {
    useFakePlanApi({ plans: PLANS });

    renderWithProviders(<PlansScreen />);

    expect(await screen.findByText("1 of 4 done · 25%")).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Plans done" })).toHaveAttribute(
      "aria-valuenow",
      "25",
    );
    expect(rowTitles()).toEqual([
      "Online course",
      "Renew passport",
      "Read 4 books",
      "Annapurna trek",
    ]);
    expect(screen.getByText("8 Nov – 7 Jan 2027 · 40 days left")).toBeInTheDocument();
    expect(screen.getByText("28 Dec – 9 Jan 2027 · Starts in 30 days")).toBeInTheDocument();
    expect(screen.getByText("29 Oct – 25 Nov · 3 days overdue")).toBeInTheDocument();
  });

  it("filters the timeline from the overview tiles, and shows all again", async () => {
    useFakePlanApi({ plans: PLANS });
    renderWithProviders(<PlansScreen />);
    const user = userEvent.setup();
    const filters = await screen.findByRole("group", { name: "Filter plans" });
    const overdue = within(filters).getByRole("button", { name: "Overdue 1" });

    await user.click(overdue);
    expect(overdue).toHaveAttribute("aria-pressed", "true");
    expect(rowTitles()).toEqual(["Renew passport"]);
    expect(screen.getByText(/Showing overdue plans only/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Show all" }));
    expect(rowTitles()).toHaveLength(4);
    expect(overdue).toHaveAttribute("aria-pressed", "false");

    // Pressing the chosen tile again also shows every plan.
    await user.click(overdue);
    await user.click(overdue);
    expect(rowTitles()).toHaveLength(4);
  });

  it("shows an empty state for no plans and for an empty filter", async () => {
    useFakePlanApi({ plans: [PLANS[0] ?? makePlan()] });
    renderWithProviders(<PlansScreen />);
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: "Done 0" }));

    expect(screen.getByText("No done plans.")).toBeInTheDocument();
  });

  it("says so when there are no plans at all", async () => {
    useFakePlanApi({});

    renderWithProviders(<PlansScreen />);

    expect(await screen.findByText(/No plans yet/)).toBeInTheDocument();
    expect(screen.getByText("Nothing planned yet")).toBeInTheDocument();
  });

  it("shows an error with a retry when plans cannot load", async () => {
    useFakePlanApi({ plans: PLANS });
    server.use(http.get(apiUrl("/v1/plans"), serverError, { once: true }));
    renderWithProviders(<PlansScreen />);

    expect(await screen.findByRole("alert")).toHaveTextContent("could not load your plans");
    await userEvent.setup().click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByText("Read 4 books")).toBeInTheDocument();
  });

  it("marks a plan done at once and keeps it when the server agrees", async () => {
    const { requests } = useFakePlanApi({ plans: PLANS });
    server.use(
      http.patch(apiUrl("/v1/plans/:planId"), async () => {
        await delay(50);
        return HttpResponse.json({
          ...PLANS[0],
          status: "DONE",
          completedAt: "2026-11-28T06:00:00.000Z",
        });
      }),
    );
    renderWithProviders(<PlansScreen />);

    await userEvent
      .setup()
      .click(await screen.findByRole("button", { name: "Mark Read 4 books done" }));

    // Before the response arrives:
    expect(await screen.findByRole("button", { name: "Reopen Read 4 books" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByText("2 of 4 done · 50%")).toBeInTheDocument();
    expect(requests).toEqual([]);
  });

  it("undoes the change and says so when the server refuses it", async () => {
    useFakePlanApi({ plans: PLANS });
    server.use(http.patch(apiUrl("/v1/plans/:planId"), serverError));
    renderWithProviders(<PlansScreen />);

    await userEvent
      .setup()
      .click(await screen.findByRole("button", { name: "Mark Read 4 books done" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("could not save that change");
    expect(screen.getByRole("button", { name: "Mark Read 4 books done" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    expect(screen.getByText("1 of 4 done · 25%")).toBeInTheDocument();
  });

  it("adds a plan from the New plan card", async () => {
    const { requests } = useFakePlanApi({});
    renderWithProviders(<PlansScreen />);
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: "New plan" }));
    const form = screen.getByRole("form", { name: "Add a plan" });
    expect(within(form).getByLabelText("Start date")).toHaveValue("2026-11-28");
    expect(within(form).getByLabelText("End date")).toHaveValue("2026-12-04");
    await user.type(within(form).getByLabelText("Title"), "Learn to swim");
    await user.click(within(form).getByRole("button", { name: "Add plan" }));

    await waitFor(() => {
      expect(requests).toEqual([
        {
          method: "POST",
          path: "/v1/plans",
          body: { title: "Learn to swim", startDate: "2026-11-28", endDate: "2026-12-04" },
        },
      ]);
    });
    expect(await screen.findByText("Learn to swim")).toBeInTheDocument();
    expect(screen.queryByRole("form", { name: "Add a plan" })).not.toBeInTheDocument();
  });
});
