import { screen, userEvent, waitFor } from "@testing-library/react-native";
import { TodayScreen } from "@/features/today/today-screen";
import { todayInTimeZone } from "@/lib/dates";
import { makeActivity, problem, USER } from "@tests/support/api-data";
import { json, type SentRequest } from "@tests/support/fake-fetch";
import { renderScreen } from "@tests/support/render";
import { makeSession } from "@tests/support/session";

/** The API: the user, and `activities` for any day. */
function api(activities: ReturnType<typeof makeActivity>[]) {
  return (request: SentRequest) => {
    if (request.path === "/v1/me") return json(USER);
    if (request.path === "/v1/activities") return json({ items: activities, nextCursor: null });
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
    const list = sent.find((request) => request.path === "/v1/activities");
    expect(list?.headers.get("Authorization")).toBe("Bearer access-first");
    expect(list?.query.get("date")).toBe(todayInTimeZone(USER.timeZone));
  });

  it("says when nothing is planned", async () => {
    await renderScreen(<TodayScreen />, { session: makeSession(), answer: api([]) });

    expect(await screen.findByText("Nothing planned for this day yet.")).toBeOnTheScreen();
    expect(screen.queryByText(/done$/)).not.toBeOnTheScreen();
  });

  it("says when the day cannot be loaded", async () => {
    await renderScreen(<TodayScreen />, {
      session: makeSession(),
      answer: (request) =>
        request.path === "/v1/me"
          ? json(USER)
          : problem(500, "Internal Server Error", "Something went wrong on our side."),
    });

    expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong on our side.");
    expect(screen.queryByText("Loading…")).not.toBeOnTheScreen();
  });

  it("logs out on the server and forgets the session", async () => {
    const { sent, session } = await renderScreen(<TodayScreen />, {
      session: makeSession(),
      answer: api([]),
    });
    await screen.findByText("Nothing planned for this day yet.");

    await userEvent.setup().press(screen.getByRole("button", { name: "Log out" }));

    await waitFor(() => {
      expect(session.current()).toBeUndefined();
    });
    const logout = sent.find((request) => request.path === "/v1/auth/logout");
    expect(JSON.parse(logout?.body ?? "")).toEqual({ refreshToken: "refresh-first" });
  });

  it("forgets the session even when the server cannot be reached", async () => {
    const { session } = await renderScreen(<TodayScreen />, {
      session: makeSession(),
      answer: (request) =>
        request.path === "/v1/auth/logout"
          ? Promise.reject(new TypeError("Network request failed"))
          : api([])(request),
    });
    await screen.findByText("Nothing planned for this day yet.");

    await userEvent.setup().press(screen.getByRole("button", { name: "Log out" }));

    await waitFor(() => {
      expect(session.current()).toBeUndefined();
    });
  });
});
