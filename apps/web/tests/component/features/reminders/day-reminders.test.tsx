import { act } from "@testing-library/react";
import { delay, http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Insights } from "@/features/insights/types";
import type { Plan } from "@/features/plans/types";
import { ReminderRunner } from "@/features/reminders/components/reminder-runner";
import { changeReminderSettings } from "@/features/reminders/reminder-settings";
import { apiUrl } from "@tests/support/api-url";
import { useFakeNotifications } from "@tests/support/fake-notifications";
import { TEST_USER } from "@tests/support/fixtures";
import { makeInsights, NOTHING } from "@tests/support/insight-fixtures";
import { server } from "@tests/support/msw-server";
import { makePlan } from "@tests/support/plan-fixtures";
import { renderWithProviders } from "@tests/support/render-with-providers";

// 26 December in Kathmandu, where TEST_USER lives, whatever this computer's time zone is.
const AT_19_59 = new Date("2026-12-26T14:14:00Z");
const AT_21_00 = new Date("2026-12-26T15:15:00Z");
const TODAY = "2026-12-26";
const ONE_MINUTE_MS = 60_000;
const ANSWER_MS = 1_000;

const nothingToday = makeInsights({ buckets: [{ start: TODAY, totals: NOTHING }] });
const loggedToday = makeInsights({
  buckets: [{ start: TODAY, totals: { ...NOTHING, activitiesDone: 1 } }],
});

/** Answers as the API would, and counts how often it was asked. */
function useDayApi({ insights = nothingToday, plans = [] }: DayApi = {}) {
  const asked = { insights: 0, plans: 0 };
  server.use(
    http.get(apiUrl("/v1/insights"), async () => {
      asked.insights += 1;
      await delay(ANSWER_MS);
      return HttpResponse.json(insights);
    }),
    http.get(apiUrl("/v1/plans"), () => {
      asked.plans += 1;
      return HttpResponse.json({ items: plans, nextCursor: null });
    }),
  );
  return asked;
}

interface DayApi {
  insights?: Insights;
  plans?: Plan[];
}

function wait(ms: number) {
  return act(() => vi.advanceTimersByTimeAsync(ms));
}

/** Requests also need real time to travel through the test server. */
async function settle() {
  for (let turn = 0; turn < 20; turn += 1) {
    await act(() => vi.advanceTimersByTimeAsync(ANSWER_MS / 10));
    await new Promise((resolve) => {
      setImmediate(resolve);
    });
  }
}

beforeEach(() => {
  vi.useFakeTimers({
    now: AT_19_59,
    toFake: ["Date", "setTimeout", "clearTimeout", "setInterval", "clearInterval"],
  });
});
afterEach(() => {
  vi.useRealTimers();
});

describe("ReminderRunner: daily reminder", () => {
  it("comes at the chosen time when nothing was logged, once", async () => {
    const asked = useDayApi();
    const { titles } = useFakeNotifications();
    changeReminderSettings({ daily: true, dailyTime: "20:00" });
    renderWithProviders(<ReminderRunner user={TEST_USER} />);
    await settle();
    expect(asked.insights).toBe(0);

    await wait(ONE_MINUTE_MS);
    await settle();
    expect(titles()).toEqual(["Nothing logged today"]);

    await wait(5 * ONE_MINUTE_MS);
    await settle();
    expect(titles()).toHaveLength(1);
  });

  it("stays quiet when something was logged, and does not keep asking", async () => {
    vi.setSystemTime(AT_21_00);
    const asked = useDayApi({ insights: loggedToday });
    const { titles } = useFakeNotifications();
    changeReminderSettings({ daily: true });
    renderWithProviders(<ReminderRunner user={TEST_USER} />);
    await settle();
    await wait(5 * ONE_MINUTE_MS);
    await settle();

    expect(titles()).toEqual([]);
    expect(asked.insights).toBe(1);
  });

  it("still comes when Meridian is opened late, but not again after a reload", async () => {
    vi.setSystemTime(AT_21_00);
    useDayApi();
    const { titles } = useFakeNotifications();
    changeReminderSettings({ daily: true });
    const { unmount } = renderWithProviders(<ReminderRunner user={TEST_USER} />);
    await settle();
    expect(titles()).toHaveLength(1);

    unmount();
    renderWithProviders(<ReminderRunner user={TEST_USER} />);
    await settle();
    expect(titles()).toHaveLength(1);
  });

  it("comes once with two tabs open", async () => {
    vi.setSystemTime(AT_21_00);
    useDayApi();
    const { titles } = useFakeNotifications();
    changeReminderSettings({ daily: true });
    renderWithProviders(<ReminderRunner user={TEST_USER} />);
    renderWithProviders(<ReminderRunner user={TEST_USER} />);
    await settle();

    expect(titles()).toHaveLength(1);
  });

  it("tries again after the API could not be reached", async () => {
    vi.setSystemTime(AT_21_00);
    server.use(http.get(apiUrl("/v1/insights"), () => HttpResponse.error()));
    const { titles } = useFakeNotifications();
    changeReminderSettings({ daily: true });
    renderWithProviders(<ReminderRunner user={TEST_USER} />);
    await settle();
    expect(titles()).toEqual([]);

    useDayApi();
    await wait(ONE_MINUTE_MS);
    await settle();
    expect(titles()).toEqual(["Nothing logged today"]);
  });

  it("says nothing after logging out while the check was under way", async () => {
    vi.setSystemTime(AT_21_00);
    useDayApi();
    const { titles } = useFakeNotifications();
    changeReminderSettings({ daily: true });
    renderWithProviders(<ReminderRunner user={TEST_USER} />).unmount();
    await settle();

    expect(titles()).toEqual([]);
  });

  it("waits for the browser's permission instead of losing the reminder", async () => {
    vi.setSystemTime(AT_21_00);
    const asked = useDayApi();
    const { titles, setPermission } = useFakeNotifications({ permission: "denied" });
    changeReminderSettings({ daily: true });
    renderWithProviders(<ReminderRunner user={TEST_USER} />);
    await settle();
    expect(asked.insights).toBe(0);

    setPermission("granted");
    await wait(ONE_MINUTE_MS);
    await settle();
    expect(titles()).toHaveLength(1);
  });
});

describe("ReminderRunner: plans", () => {
  it("names the plans that start today or end tomorrow", async () => {
    const asked = useDayApi({
      plans: [
        makePlan({ title: "Trek", startDate: TODAY, endDate: "2027-01-05" }),
        makePlan({ title: "Read 4 books", startDate: "2026-12-01", endDate: "2026-12-27" }),
        makePlan({ title: "Save up", startDate: "2026-12-01", endDate: "2027-03-01" }),
      ],
    });
    const { titles } = useFakeNotifications();
    changeReminderSettings({ plans: true });
    renderWithProviders(<ReminderRunner user={TEST_USER} />);
    await settle();
    await wait(5 * ONE_MINUTE_MS);
    await settle();

    expect(titles()).toEqual(["Trek", "Read 4 books"]);
    expect(asked).toEqual({ insights: 0, plans: 1 });
  });
});
