import { onlineManager } from "@tanstack/react-query";
import { act, screen, userEvent, waitFor } from "@testing-library/react-native";
import { PlansScreen } from "@/features/plans/plans-screen";
import { addDays, formatFullDate, todayInTimeZone } from "@/lib/dates";
import { answerAlerts } from "@tests/support/alerts";
import { problem, USER } from "@tests/support/api-data";
import { answerDatePicker } from "@tests/support/date-picker";
import type { SentRequest } from "@tests/support/fake-fetch";
import { createFakePlans } from "@tests/support/fake-plans";
import { makePlan } from "@tests/support/plan-fixtures";
import { renderScreen } from "@tests/support/render";
import { makeSession } from "@tests/support/session";

const TODAY = todayInTimeZone(USER.timeZone);
const daysFromNow = (days: number) => addDays(TODAY, days);

const RUNNING = makePlan({
  title: "Run 10 km",
  startDate: daysFromNow(-5),
  endDate: daysFromNow(12),
});
// The server said "in progress" when it was saved; the phone knows better.
const LATE = makePlan({ title: "Paint", startDate: daysFromNow(-9), endDate: daysFromNow(-3) });
const NEXT = makePlan({ title: "Trek", startDate: daysFromNow(7), endDate: daysFromNow(20) });

const button = (name: string | RegExp) => screen.getByRole("button", { name });

async function renderPlans(
  plans = [LATE, RUNNING, NEXT],
  override?: (request: SentRequest) => Response | undefined,
) {
  const fake = createFakePlans(plans, override);
  const app = await renderScreen(<PlansScreen />, { session: makeSession(), answer: fake.answer });
  return { ...app, fake, user: userEvent.setup() };
}

const failOn = (method: string) => (request: SentRequest) =>
  request.method === method ? problem(500, "Server error", "Something broke.") : undefined;

afterEach(() => {
  jest.restoreAllMocks();
  onlineManager.setOnline(true);
});

describe("Plans: list", () => {
  it("says where each plan stands, worked out from today", async () => {
    await renderPlans();

    expect(await screen.findByText("Overdue · 3 days overdue")).toBeOnTheScreen();
    expect(screen.getByText("In progress · 12 days left")).toBeOnTheScreen();
    expect(screen.getByText("Upcoming · Starts in 7 days")).toBeOnTheScreen();
  });

  it("filters by status, with counts", async () => {
    const { user } = await renderPlans();
    await user.press(await screen.findByRole("radio", { name: "Overdue (1)" }));

    expect(screen.getByText("Paint")).toBeOnTheScreen();
    expect(screen.queryByText("Trek")).not.toBeOnTheScreen();
    await user.press(screen.getByRole("radio", { name: "Done (0)" }));

    expect(screen.getByText("No plans like that.")).toBeOnTheScreen();
  });

  it("invites the first plan, and says when loading failed", async () => {
    await renderPlans([]);
    expect(await screen.findByText(/No plans yet/)).toBeOnTheScreen();
    await screen.unmount();

    await renderPlans([], (request) =>
      request.path === "/v1/plans" ? problem(500, "Server error", "Something broke.") : undefined,
    );
    expect(await screen.findByRole("alert")).toBeOnTheScreen();
    expect(screen.queryByText(/No plans yet/)).not.toBeOnTheScreen();
  });
});

describe("Plans: completing", () => {
  it("completes a plan and reopens it", async () => {
    const { user, fake } = await renderPlans([RUNNING]);
    await user.press(await screen.findByRole("button", { name: "Complete Run 10 km" }));
    await user.press(await screen.findByRole("button", { name: "Reopen Run 10 km" }));

    expect(await screen.findByText("In progress · 12 days left")).toBeOnTheScreen();
    await waitFor(() => {
      expect(fake.plans.get(RUNNING.id)?.completedAt).toBeNull();
    });
  });

  it("goes back and says so when the save fails", async () => {
    const { user } = await renderPlans([RUNNING], failOn("PATCH"));
    await user.press(await screen.findByRole("button", { name: "Complete Run 10 km" }));

    expect(await screen.findByRole("alert")).toBeOnTheScreen();
    expect(screen.getByText("In progress · 12 days left")).toBeOnTheScreen();
  });
});

describe("Plans: adding and changing", () => {
  it("adds a plan with dates from the calendar", async () => {
    answerDatePicker({ year: 2099, month: 1, day: 5 });
    const { user, fake } = await renderPlans([]);
    await screen.findByText(/No plans yet/);
    await user.press(button("New plan"));
    await user.type(screen.getByLabelText("Title"), "Learn guitar");
    await user.press(button(`End, ${formatFullDate(daysFromNow(6))}`));
    await user.press(button("Save plan"));

    expect(await screen.findByText("Learn guitar")).toBeOnTheScreen();
    expect([...fake.plans.values()][0]).toMatchObject({
      title: "Learn guitar",
      startDate: TODAY,
      endDate: "2099-01-05",
      description: null,
    });
  });

  it("refuses an end before the start and sends nothing", async () => {
    answerDatePicker({ year: 2020, month: 1, day: 5 });
    const { user, fake } = await renderPlans([]);
    await screen.findByText(/No plans yet/);
    await user.press(button("New plan"));
    await user.type(screen.getByLabelText("Title"), "Learn guitar");
    await user.press(button(/^End/));
    await user.press(button("Save plan"));

    expect(screen.getByText(/on or after the start/i)).toBeOnTheScreen();
    expect(fake.plans.size).toBe(0);
  });

  it("edits a plan and removes its description", async () => {
    const { user, fake } = await renderPlans([{ ...RUNNING, description: "Slowly" }]);
    await user.press(await screen.findByRole("button", { name: "Edit Run 10 km" }));
    await user.clear(screen.getByLabelText("Title"));
    await user.type(screen.getByLabelText("Title"), "Run 20 km");
    await user.clear(screen.getByLabelText("Description (optional)"));
    await user.press(button("Save plan"));

    expect(await screen.findByText("Run 20 km")).toBeOnTheScreen();
    expect(fake.plans.get(RUNNING.id)).toMatchObject({ title: "Run 20 km", description: null });
  });

  it("deletes only after a yes", async () => {
    const { user, fake } = await renderPlans([RUNNING]);
    answerAlerts("Cancel", "Delete");
    await user.press(await screen.findByRole("button", { name: "Delete Run 10 km" }));
    expect(fake.plans.size).toBe(1);
    await user.press(button("Delete Run 10 km"));

    expect(await screen.findByText(/No plans yet/)).toBeOnTheScreen();
  });

  it("keeps the plan and says so when deleting fails", async () => {
    const { user } = await renderPlans([RUNNING], failOn("DELETE"));
    answerAlerts("Delete");
    await user.press(await screen.findByRole("button", { name: "Delete Run 10 km" }));

    expect(await screen.findByRole("alert")).toBeOnTheScreen();
    expect(screen.getByText("Run 10 km")).toBeOnTheScreen();
  });

  it("offline, keeps the plans on screen and the form's text", async () => {
    const { user } = await renderPlans([RUNNING], (request) => {
      if (request.method === "POST") throw new TypeError("Network request failed");
      return undefined;
    });
    await screen.findByText("Run 10 km");
    await act(() => {
      onlineManager.setOnline(false);
    });
    await user.press(button("New plan"));
    await user.type(screen.getByLabelText("Title"), "Swim");
    await user.press(button("Save plan"));

    expect(await screen.findByRole("button", { name: "Save plan" })).toBeOnTheScreen();
    expect(screen.getAllByRole("alert").length).toBeGreaterThan(0);
    expect(screen.getByLabelText("Title")).toHaveDisplayValue("Swim");
    expect(screen.getByText("Run 10 km")).toBeOnTheScreen();
  });
});
