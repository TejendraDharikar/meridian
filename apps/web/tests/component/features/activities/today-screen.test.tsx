import { onlineManager } from "@tanstack/react-query";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { delay, http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TodayScreen } from "@/features/activities/components/today-screen";
import { EXERCISE, makeActivity, TEST_DAY } from "@tests/support/activity-fixtures";
import { apiUrl } from "@tests/support/api-url";
import { ANY_CLIENT_ID } from "@tests/support/client-id";
import { useFakeActivityApi } from "@tests/support/fake-activity-api";
import { useFakeMetricApi } from "@tests/support/fake-metric-api";
import { problem, PROBLEM_HEADERS } from "@tests/support/fixtures";
import { makeEntry, makeMetric } from "@tests/support/metric-fixtures";
import { server } from "@tests/support/msw-server";
import { routerMock } from "@tests/support/next-navigation-mock";
import { renderWithProviders } from "@tests/support/render-with-providers";

// Pin the clock (Date only, so user-event timers stay real): today is 5 Dec in Kathmandu.
const NOW = new Date("2026-12-05T06:00:00Z");

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

function renderDay(requestedDate: string | undefined = TEST_DAY) {
  return renderWithProviders(<TodayScreen requestedDate={requestedDate} />);
}

function activityList() {
  return screen.getByRole("list");
}

describe("TodayScreen", () => {
  it("shows the day's progress and activities with their categories", async () => {
    useFakeActivityApi({
      categories: [EXERCISE],
      activities: [
        makeActivity({ title: "Morning run", categoryId: EXERCISE.id, minutes: 30, isDone: true }),
        makeActivity({ title: "Read", minutes: 90 }),
        makeActivity({ title: "Another day", date: "2026-11-27" }),
      ],
    });

    renderDay();

    expect(await screen.findByRole("img", { name: "1 of 2 activities done" })).toBeInTheDocument();
    const hero = screen.getByRole("region", { name: "Day progress" });
    expect(within(hero).getByText("30m")).toBeInTheDocument();
    expect(within(hero).getByText("2h")).toBeInTheDocument();
    const list = activityList();
    expect(within(list).getByLabelText("Morning run")).toBeChecked();
    expect(within(list).getByLabelText("Read")).not.toBeChecked();
    expect(within(list).getByText("Exercise")).toBeInTheDocument();
    expect(screen.queryByText("Another day")).not.toBeInTheDocument();
  });

  it("counts metrics logged on the day in the progress ring", async () => {
    const sleep = makeMetric({ name: "Sleep" });
    const water = makeMetric({ name: "Water" });
    useFakeActivityApi({ activities: [makeActivity({ title: "Read", date: "2026-12-05" })] });
    useFakeMetricApi({
      metrics: [sleep, water],
      entries: [
        makeEntry({ metricId: sleep.id, date: "2026-12-05", value: 7 }),
        makeEntry({ metricId: water.id, date: "2026-12-04", value: 4 }),
      ],
    });

    renderDay("2026-12-05");

    expect(
      await screen.findByRole("img", {
        name: "1 of 3 done: 0 of 1 activities, 1 of 2 metrics logged",
      }),
    ).toBeInTheDocument();
  });

  it("opens on today in the user's time zone when no valid date is asked for", async () => {
    useFakeActivityApi({});

    renderDay("2026-02-30");

    expect(await screen.findByRole("heading", { level: 1, name: "Today" })).toBeInTheDocument();
    expect(screen.getByText("Saturday, 5 December 2026")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Today" })).not.toBeInTheDocument();
  });

  it("moves between days through the URL, with plain /today for today", async () => {
    useFakeActivityApi({});
    renderDay();
    const user = userEvent.setup();

    expect(
      await screen.findByRole("heading", { level: 1, name: "Saturday, 28 November 2026" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Previous day" }));
    await user.click(screen.getByRole("button", { name: "Next day" }));
    await user.click(screen.getByRole("button", { name: "Today" }));

    expect(routerMock.push.mock.calls).toEqual([
      ["/today?date=2026-11-27"],
      ["/today?date=2026-11-29"],
      ["/today"],
    ]);
  });

  it("shows an empty state for a day with nothing logged", async () => {
    useFakeActivityApi({});

    renderDay();

    expect(await screen.findByText(/Nothing planned for this day yet/)).toBeInTheDocument();
    expect(await screen.findByRole("img", { name: "0 of 0 activities done" })).toBeInTheDocument();
  });

  it("opens the form from New activity, adds the activity and closes the form", async () => {
    useFakeActivityApi({});
    renderDay();
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: "New activity" }));
    const form = screen.getByRole("form", { name: "Add an activity" });
    expect(within(form).getByLabelText("Title")).toHaveFocus();
    await user.type(within(form).getByLabelText("Title"), "Evening walk");
    await user.click(within(form).getByRole("button", { name: "Add activity" }));

    expect(await screen.findByText("Evening walk")).toBeInTheDocument();
    expect(screen.queryByRole("form", { name: "Add an activity" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "New activity" })).toBeInTheDocument();
  });

  it("shows an error with a retry when the list cannot load", async () => {
    useFakeActivityApi({ activities: [makeActivity({ title: "Morning run" })] });
    server.use(
      http.get(
        apiUrl("/v1/activities"),
        () =>
          HttpResponse.json(problem(500, "Internal Server Error"), {
            status: 500,
            headers: PROBLEM_HEADERS,
          }),
        { once: true },
      ),
    );
    renderDay();

    expect(await screen.findByRole("alert")).toHaveTextContent("could not load your activities");
    await userEvent.setup().click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByLabelText("Morning run")).toBeInTheDocument();
  });

  it("ticks an activity at once and keeps the tick when the server agrees", async () => {
    const run = makeActivity({ title: "Morning run", minutes: 30 });
    useFakeActivityApi({ activities: [run] });
    server.use(
      http.patch(apiUrl("/v1/activities/:activityId"), async () => {
        await delay(50);
        return HttpResponse.json({ ...run, isDone: true, doneAt: "2026-11-28T03:00:00.000Z" });
      }),
    );
    renderDay();

    await userEvent.setup().click(await screen.findByLabelText("Morning run"));

    // Before the response arrives:
    expect(screen.getByLabelText("Morning run")).toBeChecked();
    expect(screen.getByRole("img", { name: "1 of 1 activities done" })).toBeInTheDocument();
  });

  it("undoes the tick and says so when the server refuses it", async () => {
    useFakeActivityApi({ activities: [makeActivity({ title: "Morning run" })] });
    server.use(
      http.patch(apiUrl("/v1/activities/:activityId"), () =>
        HttpResponse.json(problem(500, "Internal Server Error"), {
          status: 500,
          headers: PROBLEM_HEADERS,
        }),
      ),
    );
    renderDay();

    await userEvent.setup().click(await screen.findByLabelText("Morning run"));

    expect(await screen.findByRole("alert")).toHaveTextContent("could not save that tick");
    // The box keeps its optimistic tick until the failed request settles, a render after the alert.
    await waitFor(() => {
      expect(screen.getByLabelText("Morning run")).not.toBeChecked();
    });
    expect(screen.getByRole("img", { name: "0 of 1 activities done" })).toBeInTheDocument();
  });

  it("offers a retry in the hero when the day's progress fails to load", async () => {
    useFakeActivityApi({ activities: [makeActivity({ title: "Morning run" })] });
    server.use(
      http.get(
        apiUrl("/v1/activities/summary"),
        () =>
          HttpResponse.json(problem(500, "Internal Server Error"), {
            status: 500,
            headers: PROBLEM_HEADERS,
          }),
        { once: true },
      ),
    );
    renderDay();

    expect(await screen.findByText(/could not load this day's progress/)).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByRole("img", { name: "0 of 1 activities done" })).toBeInTheDocument();
  });

  it("quick-adds an activity from its title, then clears the field and keeps focus", async () => {
    const api = useFakeActivityApi({});
    renderDay();
    const user = userEvent.setup();

    const field = await screen.findByLabelText("New activity title");
    await user.type(field, "  Call the bank  {Enter}");

    expect(await screen.findByLabelText("Call the bank")).toBeInTheDocument();
    expect(field).toHaveValue("");
    expect(field).toHaveFocus();
    expect(api.requests).toContainEqual({
      method: "POST",
      path: "/v1/activities",
      body: { id: ANY_CLIENT_ID, date: TEST_DAY, title: "Call the bank" },
    });
    // No minutes or category yet, so the row shows neither.
    expect(within(activityList()).queryByText("0m")).not.toBeInTheDocument();
  });

  it("does not quick-add a blank title and shows the API's reason when adding fails", async () => {
    const api = useFakeActivityApi({});
    server.use(
      http.post(apiUrl("/v1/activities"), () =>
        HttpResponse.json(
          problem(400, "Bad Request", {
            errors: [{ path: "/body/title", message: "is too long" }],
          }),
          { status: 400, headers: PROBLEM_HEADERS },
        ),
      ),
    );
    renderDay();
    const user = userEvent.setup();
    const field = await screen.findByLabelText("New activity title");

    expect(screen.getByRole("button", { name: "Add" })).toBeDisabled();
    await user.type(field, "   {Enter}");
    expect(api.requests).toEqual([]);

    await user.type(field, "Something{Enter}");
    expect(await screen.findByRole("alert")).toHaveTextContent("is too long");
    expect(field).toHaveAttribute("aria-invalid", "true");
    expect(field).toHaveValue("   Something");
  });

  it("offers to move yesterday's unfinished activities onto today, and only on today", async () => {
    // Today is 5 December.
    const api = useFakeActivityApi({
      activities: [
        makeActivity({ title: "Call the bank", date: "2026-12-04" }),
        makeActivity({ title: "Water plants", date: "2026-12-04" }),
        makeActivity({ title: "Already done", date: "2026-12-04", isDone: true }),
      ],
    });
    // No date asked for: the screen opens on today.
    renderWithProviders(<TodayScreen requestedDate={undefined} />);
    const user = userEvent.setup();

    const notice = await screen.findByText(/2 not done yesterday/);
    expect(notice).toHaveTextContent("2 not done yesterday: Call the bank, Water plants");
    await user.click(screen.getByRole("button", { name: "Move to today" }));

    expect(await screen.findByLabelText("Call the bank")).toBeInTheDocument();
    expect(screen.getByLabelText("Water plants")).toBeInTheDocument();
    expect(screen.queryByText(/not done yesterday/)).not.toBeInTheDocument();
    expect(api.requests).toContainEqual({
      method: "POST",
      path: "/v1/activities/move-unfinished",
      body: { fromDate: "2026-12-04", toDate: "2026-12-05" },
    });
  });

  it("does not show yesterday's leftovers on another day", async () => {
    useFakeActivityApi({ activities: [makeActivity({ title: "Old", date: TEST_DAY })] });

    renderDay("2026-11-29");

    expect(await screen.findByText(/Nothing planned for this day yet/)).toBeInTheDocument();
    expect(screen.queryByText(/not done yesterday/)).not.toBeInTheDocument();
  });
});

describe("TodayScreen offline (ADR 0025, step 4)", () => {
  function goOffline() {
    act(() => {
      onlineManager.setOnline(false);
    });
  }

  function goOnline() {
    act(() => {
      onlineManager.setOnline(true);
    });
  }

  it("adds and ticks offline, shows them waiting, and sends them in order once online", async () => {
    const api = useFakeActivityApi({ activities: [makeActivity({ title: "Run", minutes: 30 })] });
    renderDay();
    expect(await screen.findByRole("img", { name: "0 of 1 activities done" })).toBeInTheDocument();
    const user = userEvent.setup();
    goOffline();

    const field = screen.getByLabelText("New activity title");
    await user.type(field, "Stretch{Enter}");
    await user.click(within(activityList()).getByLabelText("Run"));

    expect(field).toHaveValue("");
    expect(within(activityList()).getByLabelText("Stretch")).toBeInTheDocument();
    expect(within(activityList()).getAllByText("Waiting to send")).toHaveLength(2);
    expect(screen.getByRole("img", { name: "1 of 2 activities done" })).toBeInTheDocument();
    expect(api.requests.filter((request) => request.method !== "GET")).toEqual([]);

    goOnline();

    await waitFor(() => {
      expect(within(activityList()).queryByText("Waiting to send")).not.toBeInTheDocument();
    });
    expect(api.requests.map((request) => `${request.method} ${request.path}`)).toEqual([
      "POST /v1/activities",
      expect.stringMatching(/^PATCH \/v1\/activities\//),
    ]);
    expect(api.requests[0]?.body).toEqual({ id: ANY_CLIENT_ID, date: TEST_DAY, title: "Stretch" });
    expect(screen.getByRole("img", { name: "1 of 2 activities done" })).toBeInTheDocument();
  });

  it("drops a queued save the server refuses, so the list matches the server again", async () => {
    useFakeActivityApi({});
    server.use(
      http.post(apiUrl("/v1/activities"), () =>
        HttpResponse.json(problem(409, "Conflict"), { status: 409, headers: PROBLEM_HEADERS }),
      ),
    );
    renderDay();
    expect(await screen.findByText(/Nothing planned for this day yet/)).toBeInTheDocument();
    const user = userEvent.setup();
    goOffline();

    await user.type(screen.getByLabelText("New activity title"), "Stretch{Enter}");
    expect(within(activityList()).getByLabelText("Stretch")).toBeInTheDocument();

    goOnline();

    expect(await screen.findByText(/Nothing planned for this day yet/)).toBeInTheDocument();
  });
});
