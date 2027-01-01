import { act, screen, userEvent, waitFor } from "@testing-library/react-native";
import { ReminderSync } from "@/features/reminders/reminder-sync";
import { RemindersScreen } from "@/features/reminders/reminders-screen";
import { TodayScreen } from "@/features/today/today-screen";
import { addDays, todayInTimeZone } from "@/lib/dates";
import { makeActivity, USER } from "@tests/support/api-data";
import { answerTimePicker } from "@tests/support/date-picker";
import { createFakeAlarms } from "@tests/support/fake-alarms";
import { json, type SentRequest } from "@tests/support/fake-fetch";
import { makeInsights, NOTHING } from "@tests/support/insights-data";
import { makePlan } from "@tests/support/plan-fixtures";
import { renderScreen } from "@tests/support/render";
import { makeSession } from "@tests/support/session";
import { waitForListUpdates } from "@tests/support/wait";

const TODAY = todayInTimeZone(USER.timeZone);
const PLAN = makePlan({ startDate: addDays(TODAY, 5), endDate: addDays(TODAY, 20) });

function answer({ path, method }: SentRequest) {
  if (path === "/v1/me") return json(USER);
  if (path === "/v1/insights") return json(makeInsights({ totals: NOTHING }));
  if (path === "/v1/plans") return json({ items: [PLAN], nextCursor: null });
  if (method === "POST") return json(makeActivity({ title: "Run" }), 201);
  return json({ items: [], nextCursor: null });
}

async function renderReminders(alarms = createFakeAlarms()) {
  const app = await renderScreen(
    <>
      <ReminderSync />
      <RemindersScreen />
    </>,
    { session: makeSession(), answer, alarms },
  );
  return { ...app, user: userEvent.setup() };
}

async function press(name: string) {
  await userEvent.setup().press(screen.getByRole("switch", { name }));
}

afterEach(async () => {
  await waitForListUpdates();
  jest.restoreAllMocks();
});

describe("Reminders", () => {
  it("starts with everything off, and loads nothing for it", async () => {
    const { sent, alarms } = await renderReminders();

    for (const name of ["Daily reminder", "Plans", "Rest timer"]) {
      expect(screen.getByRole("switch", { name })).not.toBeChecked();
    }
    expect(sent).toHaveLength(0);
    expect(alarms.scheduled.size).toBe(0);
  });

  it("sets the daily reminder at the chosen time, and cancels it when turned off", async () => {
    answerTimePicker("21:30");
    const { user, alarms } = await renderReminders();
    await press("Daily reminder");
    await user.press(await screen.findByRole("button", { name: "Time, 8:00 pm" }));

    expect(await screen.findByRole("button", { name: "Time, 9:30 pm" })).toBeOnTheScreen();
    await waitFor(() => {
      const at = alarms.scheduled.get(`daily:${addDays(TODAY, 1)}`)?.at;
      expect([at?.getHours(), at?.getMinutes()]).toEqual([21, 30]);
    });
    await press("Daily reminder");

    await waitFor(() => {
      expect(alarms.scheduled.size).toBe(0);
    });
  });

  it("sets both mornings of a plan", async () => {
    const { alarms } = await renderReminders();
    await press("Plans");

    await waitFor(() => {
      expect([...alarms.scheduled.keys()]).toEqual([
        `plans:${PLAN.id}:start`,
        `plans:${PLAN.id}:end`,
      ]);
    });
  });

  it("stays off and explains when Android refuses", async () => {
    const { alarms } = await renderReminders(createFakeAlarms({ isAllowed: false }));
    await press("Plans");

    expect(await screen.findByText(/Android is blocking/)).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Open settings" })).toBeOnTheScreen();
    expect(screen.getByRole("switch", { name: "Plans" })).not.toBeChecked();
    expect(alarms.scheduled.size).toBe(0);
  });

  it("offers exact alarms for the rest timer until they are allowed", async () => {
    const { user } = await renderReminders();
    await press("Rest timer");
    await user.press(await screen.findByRole("button", { name: "Allow exact alarms" }));

    await waitFor(() => {
      expect(screen.queryByText(/Android may ring late/)).not.toBeOnTheScreen();
    });
  });
});

describe("Daily reminder", () => {
  it("skips today once an activity is added", async () => {
    const { reminders, alarms } = await renderScreen(
      <>
        <ReminderSync />
        <TodayScreen />
      </>,
      { session: makeSession(), answer },
    );
    const user = userEvent.setup();
    await user.press(await screen.findByRole("button", { name: "Add with details" }));
    await user.type(screen.getByLabelText(/^Activity|^Title/), "Run");
    await user.press(screen.getByRole("button", { name: "Add" }));

    await waitFor(() => {
      expect(reminders.settings().lastLoggedAt).not.toBeNull();
    });
    // Late enough that today's reminder is still to come, whenever the test runs.
    await act(() => {
      reminders.change({ daily: true, dailyTime: "23:59" });
    });
    await waitFor(() => {
      expect(alarms.scheduled.has(`daily:${addDays(TODAY, 1)}`)).toBe(true);
    });
    expect(alarms.scheduled.has(`daily:${TODAY}`)).toBe(false);
  });
});
