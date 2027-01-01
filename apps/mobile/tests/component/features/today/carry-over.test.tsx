import { onlineManager } from "@tanstack/react-query";
import { act, screen, userEvent, waitFor } from "@testing-library/react-native";
import { TodayScreen } from "@/features/today/today-screen";
import { addDays, todayInTimeZone } from "@/lib/dates";
import { makeActivity, problem, USER } from "@tests/support/api-data";
import { createFakeDay } from "@tests/support/fake-day";
import { readFields, type SentRequest } from "@tests/support/fake-fetch";
import { renderScreen } from "@tests/support/render";
import { makeSession } from "@tests/support/session";
import { waitForListUpdates } from "@tests/support/wait";

const TODAY = todayInTimeZone(USER.timeZone);
const YESTERDAY = addDays(TODAY, -1);

const isMove = ({ path }: SentRequest) => path === "/v1/activities/move-unfinished";

async function renderToday(fake: ReturnType<typeof createFakeDay>) {
  const app = await renderScreen(<TodayScreen />, { session: makeSession(), answer: fake.answer });
  await screen.findByRole("button", { name: "Add with details" });
  return app;
}

const yesterdays = () => [
  makeActivity({ title: "Run", date: YESTERDAY }),
  makeActivity({ title: "Read", date: YESTERDAY }),
  makeActivity({ title: "Cook", date: YESTERDAY, isDone: true }),
];

afterEach(async () => {
  onlineManager.setOnline(true);
  await waitForListUpdates();
});

describe("yesterday's unfinished activities", () => {
  it("moves them all onto today, and leaves what was done", async () => {
    const fake = createFakeDay(yesterdays());
    const { sent } = await renderToday(fake);
    expect(await screen.findByText("2 not done yesterday")).toBeOnTheScreen();
    expect(screen.getByText("Run, Read")).toBeOnTheScreen();

    await userEvent.setup().press(screen.getByRole("button", { name: "Move to today" }));

    expect(await screen.findByRole("checkbox", { name: "Run, 30m" })).toBeOnTheScreen();
    expect(screen.getByRole("checkbox", { name: "Read, 30m" })).toBeOnTheScreen();
    await waitFor(() => {
      expect(screen.queryByText(/not done yesterday/)).not.toBeOnTheScreen();
    });
    expect(screen.queryByRole("checkbox", { name: /Cook/ })).not.toBeOnTheScreen();
    expect(readFields(sent.find(isMove)?.body ?? "")).toEqual({
      fromDate: YESTERDAY,
      toDate: TODAY,
    });
  });

  it("shows no card when yesterday was finished", async () => {
    await renderToday(
      createFakeDay([makeActivity({ title: "Cook", date: YESTERDAY, isDone: true })]),
    );
    await waitForListUpdates();

    expect(screen.queryByText(/not done yesterday/)).not.toBeOnTheScreen();
  });

  it("belongs to today only", async () => {
    await renderToday(createFakeDay(yesterdays()));
    await screen.findByText("2 not done yesterday");

    await userEvent.setup().press(screen.getByRole("button", { name: "Next day" }));

    expect(screen.queryByText(/not done yesterday/)).not.toBeOnTheScreen();
  });

  it("does not offer one again that was ticked offline", async () => {
    await renderToday(createFakeDay(yesterdays()));
    await screen.findByText("2 not done yesterday");
    const user = userEvent.setup();
    await act(() => {
      onlineManager.setOnline(false);
    });

    await user.press(screen.getByRole("button", { name: "Previous day" }));
    await user.press(await screen.findByRole("checkbox", { name: "Run, 30m" }));
    await user.press(screen.getByRole("button", { name: "Back to today" }));

    expect(await screen.findByText("1 not done yesterday")).toBeOnTheScreen();
    expect(screen.getByText("Read")).toBeOnTheScreen();
  });

  it("says so and keeps the card when they could not be moved", async () => {
    await renderToday(
      createFakeDay(yesterdays(), (request) =>
        isMove(request) ? problem(500, "Internal Server Error", "") : undefined,
      ),
    );

    await userEvent.setup().press(await screen.findByRole("button", { name: "Move to today" }));

    expect(await screen.findByText("Could not move them. Please try again.")).toBeOnTheScreen();
    expect(screen.getByText("2 not done yesterday")).toBeOnTheScreen();
  });
});
