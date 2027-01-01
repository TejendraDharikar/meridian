import { act, screen, userEvent, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";
import { shiftPeriod, startOfPeriod } from "@/features/insights/periods";
import { WeeklyReview } from "@/features/insights/weekly-review-card";
import { todayInTimeZone } from "@/lib/dates";
import { problem, USER } from "@tests/support/api-data";
import { createFakeDeviceStorage } from "@tests/support/device-storage";
import { json, type SentRequest } from "@tests/support/fake-fetch";
import { makeInsights, NOTHING } from "@tests/support/insights-data";
import { renderScreen } from "@tests/support/render";
import { renderAuthRoutes } from "@tests/support/router";
import { makeSession } from "@tests/support/session";
import { waitForListUpdates } from "@tests/support/wait";

const MONDAY = "2026-12-28";
const THURSDAY = "2026-12-31";
const NEXT_MONDAY = "2027-01-04";
const LAST_WEEK_START = "2026-12-21";

const answer = ({ path }: SentRequest) => json(path === "/v1/me" ? USER : makeInsights());
const options = () => ({ session: makeSession(), answer });

describe("WeeklyReview", () => {
  it("sums up last week from Monday on", async () => {
    const { sent } = await renderScreen(<WeeklyReview today={MONDAY} />, options());

    expect(await screen.findByRole("header", { name: "Your week" })).toBeOnTheScreen();
    expect(
      screen.getByText("You did 6 activities, 1 more than the week before."),
    ).toBeOnTheScreen();
    expect(sent[0]?.query.get("date")).toBe(LAST_WEEK_START);
    expect(sent[0]?.query.get("period")).toBe("WEEK");
  });

  it("leaves out money while it is locked", async () => {
    const spending = { ...NOTHING, activitiesDone: 6, expenseMinor: 50_000, incomeMinor: 90_000 };
    const { moneyLock } = await renderScreen(<WeeklyReview today={MONDAY} />, {
      session: makeSession(),
      answer: () => json(makeInsights({ totals: spending })),
      isMoneyLocked: true,
    });

    expect(await screen.findByText(/You did 6 activities/)).toBeOnTheScreen();
    expect(screen.queryByText(/You spent|You received/)).not.toBeOnTheScreen();

    await act(async () => {
      await moneyLock.unlock();
    });
    expect(screen.getByText(/You spent/)).toBeOnTheScreen();
  });

  it("asks for nothing later in the week", async () => {
    const { sent } = await renderScreen(<WeeklyReview today={THURSDAY} />, options());
    await waitForListUpdates();

    expect(screen.queryByText("Your week")).not.toBeOnTheScreen();
    expect(sent).toHaveLength(0);
  });

  it("stays closed after a restart, until the next week", async () => {
    const deviceStorage = createFakeDeviceStorage();
    const { unmount } = await renderReview(MONDAY, deviceStorage);
    await userEvent.setup().press(await screen.findByRole("button", { name: "Close your week" }));
    expect(screen.queryByText("Your week")).not.toBeOnTheScreen();
    await unmount();

    const restarted = await renderReview(MONDAY, deviceStorage);
    await waitForListUpdates();
    expect(screen.queryByText("Your week")).not.toBeOnTheScreen();
    await restarted.unmount();

    await renderReview(NEXT_MONDAY, deviceStorage);
    expect(await screen.findByText("Your week")).toBeOnTheScreen();
  });

  it("forgets that it was closed when someone logs out", async () => {
    const { savedData, closedReview } = await renderScreen(
      <WeeklyReview today={MONDAY} />,
      options(),
    );
    await userEvent.setup().press(await screen.findByRole("button", { name: "Close your week" }));
    expect(await closedReview.read()).toEqual({ week: LAST_WEEK_START });

    await act(() => savedData.forget());

    expect(await closedReview.read()).toBeNull();
  });

  it.each([
    ["nothing was logged", () => json(makeInsights({ totals: NOTHING }))],
    ["it cannot load", () => problem(500, "Internal Server Error", "Something went wrong.")],
  ])("stays away when %s", async (_reason, answerInsights) => {
    const { sent } = await renderScreen(<WeeklyReview today={MONDAY} />, {
      session: makeSession(),
      answer: answerInsights,
    });
    await waitFor(() => {
      expect(sent).toHaveLength(1);
    });
    await waitForListUpdates();

    expect(screen.queryByText("Your week")).not.toBeOnTheScreen();
    expect(screen.queryByRole("alert")).not.toBeOnTheScreen();
  });

  it("opens last week's charts, with More to go back to", async () => {
    const { sent } = await renderAuthRoutes("/", options(), () => <WeeklyReview today={MONDAY} />);

    await userEvent.setup().press(await screen.findByRole("button", { name: "See the charts" }));

    expect(await screen.findByRole("button", { name: "This week" })).toBeOnTheScreen();
    const thisWeek = startOfPeriod("WEEK", todayInTimeZone(USER.timeZone));
    expect(sent.at(-1)?.query.get("date")).toBe(shiftPeriod("WEEK", thisWeek, -1));
    await act(() => {
      router.back();
    });
    expect(await screen.findByRole("button", { name: "Log out" })).toBeOnTheScreen();
  });
});

async function renderReview(
  today: string,
  deviceStorage: ReturnType<typeof createFakeDeviceStorage>,
) {
  await renderScreen(<WeeklyReview today={today} />, { ...options(), deviceStorage });
  return { unmount: () => screen.unmount() };
}
