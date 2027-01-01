import { screen, userEvent, waitFor } from "@testing-library/react-native";
import { TodayScreen } from "@/features/today/today-screen";
import { addDays, todayInTimeZone } from "@/lib/dates";
import { makeActivity, problem, USER } from "@tests/support/api-data";
import { createFakeDay } from "@tests/support/fake-day";
import { json, type SentRequest } from "@tests/support/fake-fetch";
import { makeInsights, NOTHING } from "@tests/support/insights-data";
import { renderScreen } from "@tests/support/render";
import { makeSession } from "@tests/support/session";

const TODAY = todayInTimeZone(USER.timeZone);
const YESTERDAY = addDays(TODAY, -1);

/** The API: the user, and `activities` for any day but yesterday, which was empty. */
function api(activities: ReturnType<typeof makeActivity>[]) {
  return (request: SentRequest) => {
    if (request.path === "/v1/me") return json(USER);
    if (request.path === "/v1/activities") {
      const items = request.query.get("date") === YESTERDAY ? [] : activities;
      return json({ items, nextCursor: null });
    }
    return json({}, 204);
  };
}

describe("TodayScreen", () => {
  it("lists today's activities, in the user's own time zone, with how many are done", async () => {
    const { sent } = await renderScreen(<TodayScreen />, {
      session: makeSession(),
      answer: api([
        makeActivity({ title: "Run", minutes: 30, isDone: true }),
        makeActivity({ title: "Read", minutes: 90 }),
      ]),
    });

    expect(await screen.findByText("1 of 2 done")).toBeOnTheScreen();
    expect(screen.getByRole("checkbox", { name: "Run, 30m", checked: true })).toBeOnTheScreen();
    expect(
      screen.getByRole("checkbox", { name: "Read, 1h 30m", checked: false }),
    ).toBeOnTheScreen();
    expect(screen.getByText("Hello, Sita")).toBeOnTheScreen();
    const list = sent.find(
      ({ path, query }) => path === "/v1/activities" && query.get("date") === TODAY,
    );
    expect(list?.headers.get("Authorization")).toBe("Bearer access-first");
  });

  it("says when nothing is planned", async () => {
    await renderScreen(<TodayScreen />, { session: makeSession(), answer: api([]) });

    expect(await screen.findByText("Nothing planned for this day yet.")).toBeOnTheScreen();
    expect(screen.queryByText(/done$/)).not.toBeOnTheScreen();
  });

  it("says when the day cannot be loaded", async () => {
    await renderScreen(<TodayScreen />, {
      session: makeSession(),
      answer: createFakeDay([], ({ path }) =>
        path === "/v1/activities"
          ? problem(500, "Internal Server Error", "Something went wrong on our side.")
          : undefined,
      ).answer,
    });

    expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong on our side.");
    expect(screen.queryByText("Loading…")).not.toBeOnTheScreen();
  });

  it("steps to other days and back to today", async () => {
    const { sent } = await renderScreen(<TodayScreen />, {
      session: makeSession(),
      answer: (request) => {
        if (request.path === "/v1/me") return json(USER);
        if (request.path === "/v1/metrics") return json({ items: [], nextCursor: null });
        if (request.path === "/v1/insights") return json(makeInsights({ totals: NOTHING }));
        const date = request.query.get("date") ?? TODAY;
        const title = date === YESTERDAY ? "Yesterday's run" : "Read";
        return json({ items: [makeActivity({ date, title, minutes: 0 })], nextCursor: null });
      },
    });
    await screen.findByRole("checkbox", { name: "Read" });
    const user = userEvent.setup();

    await user.press(screen.getByRole("button", { name: "Previous day" }));

    expect(screen.getByRole("header", { name: "Yesterday" })).toBeOnTheScreen();
    expect(await screen.findByRole("checkbox", { name: "Yesterday's run" })).toBeOnTheScreen();
    expect(sent.map((request) => request.query.get("date"))).toContain(YESTERDAY);

    await user.press(screen.getByRole("button", { name: "Next day" }));
    await user.press(screen.getByRole("button", { name: "Next day" }));
    expect(screen.getByRole("header", { name: "Tomorrow" })).toBeOnTheScreen();

    await user.press(screen.getByRole("button", { name: "Back to today" }));

    expect(screen.getByRole("header", { name: "Today" })).toBeOnTheScreen();
    expect(await screen.findByRole("checkbox", { name: "Read" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Back to today" })).not.toBeOnTheScreen();
  });

  it("adds an activity to the day shown", async () => {
    const tomorrow = addDays(todayInTimeZone(USER.timeZone), 1);
    const { sent } = await renderScreen(<TodayScreen />, {
      session: makeSession(),
      answer: (request) => {
        if (request.path === "/v1/me") return json(USER);
        if (request.path === "/v1/insights") return json(makeInsights({ totals: NOTHING }));
        if (request.method === "POST") return json(makeActivity({ date: tomorrow }), 201);
        return json({ items: [], nextCursor: null });
      },
    });
    const user = userEvent.setup();
    await user.press(await screen.findByRole("button", { name: "Next day" }));

    await user.press(await screen.findByRole("button", { name: "Add with details" }));
    await user.type(screen.getByLabelText("Title"), "Pack");
    await user.press(screen.getByRole("button", { name: "Add" }));

    await waitFor(() => {
      const add = sent.find(({ method, path }) => method === "POST" && path === "/v1/activities");
      expect(add?.body).toContain(`"date":"${tomorrow}"`);
    });
  });
});
