import { screen, userEvent, waitFor } from "@testing-library/react-native";
import { TodayScreen } from "@/features/today/today-screen";
import { addDays, todayInTimeZone } from "@/lib/dates";
import { USER } from "@tests/support/api-data";
import { json } from "@tests/support/fake-fetch";
import { createFakeMetrics } from "@tests/support/fake-metrics";
import { makeEntry, makeMetric } from "@tests/support/metric-fixtures";
import { renderScreen } from "@tests/support/render";
import { makeSession } from "@tests/support/session";

const TODAY = todayInTimeZone(USER.timeZone);
const WEIGHT = makeMetric({ name: "Weight", unit: "kg" });

async function renderToday(daysAgo: number) {
  const entries = [makeEntry({ metricId: WEIGHT.id, date: addDays(TODAY, -daysAgo), value: 78 })];
  const fake = createFakeMetrics({ metrics: [WEIGHT], entries }, ({ path }) =>
    path === "/v1/activities" ? json({ items: [], nextCursor: null }) : undefined,
  );
  const app = await renderScreen(<TodayScreen />, { session: makeSession(), answer: fake.answer });
  await screen.findByText("Nothing planned for this day yet.");
  return { ...app, fake };
}

describe("Today: weigh-in", () => {
  it("asks a week after the last weight, and stops once it is logged", async () => {
    const { fake } = await renderToday(7);
    const user = userEvent.setup();
    expect(await screen.findByText("Time to weigh in")).toBeOnTheScreen();

    await user.type(screen.getByLabelText("Today's Weight"), "77.5");
    await user.press(screen.getByRole("button", { name: "Log Weight" }));

    await waitFor(() => {
      expect(screen.queryByText("Time to weigh in")).not.toBeOnTheScreen();
    });
    await waitFor(() => {
      expect(fake.values()).toContainEqual([TODAY, 77.5]);
    });
  });

  it("does not ask within the week", async () => {
    const { sent } = await renderToday(6);
    await waitFor(() => {
      expect(sent.some(({ path }) => path.endsWith("/entries"))).toBe(true);
    });
    expect(screen.queryByText("Time to weigh in")).not.toBeOnTheScreen();
  });
});
