import { onlineManager } from "@tanstack/react-query";
import { act, screen, userEvent, waitFor } from "@testing-library/react-native";
import { TodayScreen } from "@/features/today/today-screen";
import type { Routine } from "@/features/today/use-routines";
import { addDays, todayInTimeZone } from "@/lib/dates";
import { answerAlerts } from "@tests/support/alerts";
import { makeCategory, problem, USER } from "@tests/support/api-data";
import { createFakeDay } from "@tests/support/fake-day";
import { json, readFields, type SentRequest } from "@tests/support/fake-fetch";
import { makeRoutine } from "@tests/support/fake-routines";
import { renderScreen } from "@tests/support/render";
import { makeSession } from "@tests/support/session";
import { waitForListUpdates } from "@tests/support/wait";

const TODAY = todayInTimeZone(USER.timeZone);
const APPLY_PATH = "/v1/routines/apply";
const HEALTH = makeCategory({ name: "Health", kind: "ACTIVITY" });
const FOOD = makeCategory({ name: "Food", kind: "EXPENSE" });

const isRoutineWrite = ({ method, path }: SentRequest) =>
  method !== "GET" && path.startsWith("/v1/routines") && path !== APPLY_PATH;
const appliedDates = (sent: readonly SentRequest[]) =>
  sent.filter(({ path }) => path === APPLY_PATH).map(({ body }) => readFields(body).date);

type Override = Parameters<typeof createFakeDay>[1];

async function renderToday(routines: Routine[] = [], override: Override = () => undefined) {
  const day = createFakeDay(
    [],
    (request) =>
      override(request) ??
      (request.path === "/v1/categories"
        ? json({ items: [HEALTH, FOOD], nextCursor: null })
        : undefined),
    routines,
  );
  const app = await renderScreen(<TodayScreen />, { session: makeSession(), answer: day.answer });
  await screen.findByRole("header", { name: "Routines" });
  return { ...app, day };
}

async function showRoutines() {
  await userEvent.setup().press(await screen.findByRole("button", { name: "Show routines" }));
}

afterEach(async () => {
  jest.restoreAllMocks();
  await waitForListUpdates();
  onlineManager.setOnline(true);
});

describe("routines", () => {
  it("puts what is due on today's list, tagged, and folds the routines into one line", async () => {
    await renderToday([
      makeRoutine({ title: "Morning run" }),
      makeRoutine({ title: "Read", isPaused: true }),
    ]);

    expect(
      await screen.findByRole("checkbox", { name: "Morning run, 30m, routine" }),
    ).toBeOnTheScreen();
    expect(screen.queryByRole("checkbox", { name: /^Read/ })).not.toBeOnTheScreen();
    expect(screen.getByText("2 routines · 1 paused")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Edit Morning run" })).not.toBeOnTheScreen();
  });

  it("fills later days when they are opened, but never past ones", async () => {
    const { sent } = await renderToday([makeRoutine()]);
    const user = userEvent.setup();

    await user.press(screen.getByRole("button", { name: "Previous day" }));
    await user.press(screen.getByRole("button", { name: "Next day" }));
    await user.press(screen.getByRole("button", { name: "Next day" }));

    await waitFor(() => {
      expect(appliedDates(sent)).toContain(addDays(TODAY, 1));
    });
    expect(appliedDates(sent)).not.toContain(addDays(TODAY, -1));
  });

  it("asks for nothing offline, and fills the day once the connection is back", async () => {
    const { sent } = await renderToday([makeRoutine()]);
    await waitFor(() => {
      expect(appliedDates(sent)).toHaveLength(1);
    });

    await act(() => {
      onlineManager.setOnline(false);
    });
    expect(appliedDates(sent)).toHaveLength(1);
    await act(() => {
      onlineManager.setOnline(true);
    });

    await waitFor(() => {
      expect(appliedDates(sent)).toHaveLength(2);
    });
  });

  it("adds a routine on the chosen days, and today's activity with it", async () => {
    const { sent } = await renderToday();
    const user = userEvent.setup();
    expect(await screen.findByText(/^No routines yet/)).toBeOnTheScreen();

    await user.press(screen.getByRole("button", { name: "Add routine" }));
    await user.type(screen.getByLabelText("Title"), "Yoga");
    await user.press(screen.getByRole("checkbox", { name: "Sat", checked: true }));
    await user.press(screen.getByRole("checkbox", { name: "Sun", checked: true }));
    await user.type(screen.getByLabelText("Minutes (optional)"), "20");
    await user.press(await screen.findByRole("radio", { name: "Health" }));
    expect(screen.queryByRole("radio", { name: "Food" })).not.toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Save routine" }));

    expect(await screen.findByRole("checkbox", { name: "Yoga, 20m, routine" })).toBeOnTheScreen();
    expect(readFields(sent.find(isRoutineWrite)?.body ?? "")).toEqual({
      title: "Yoga",
      minutes: 20,
      weekdays: [1, 2, 3, 4, 5],
      categoryId: HEALTH.id,
    });
    await showRoutines();
    expect(await screen.findByLabelText("Yoga, Weekdays · 20m · Health")).toBeOnTheScreen();
  });

  it("asks for a title and at least one day before sending", async () => {
    const { sent } = await renderToday();
    const user = userEvent.setup();

    await user.press(screen.getByRole("button", { name: "Add routine" }));
    for (const day of ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]) {
      await user.press(screen.getByRole("checkbox", { name: day }));
    }
    await user.press(screen.getByRole("button", { name: "Save routine" }));

    expect(screen.getByText("Enter a title")).toBeOnTheScreen();
    expect(screen.getByText("Choose at least one day")).toBeOnTheScreen();
    expect(sent.some(isRoutineWrite)).toBe(false);
  });

  it("changes, pauses and resumes a routine", async () => {
    const { sent } = await renderToday([makeRoutine({ categoryId: HEALTH.id })]);
    await showRoutines();
    const user = userEvent.setup();

    await user.press(await screen.findByRole("button", { name: "Edit Morning run" }));
    await user.clear(screen.getByLabelText("Minutes (optional)"));
    await user.press(await screen.findByRole("radio", { name: "None" }));
    await user.press(screen.getByRole("button", { name: "Save routine" }));

    expect(await screen.findByLabelText("Morning run, Every day")).toBeOnTheScreen();
    expect(readFields(sent.find(isRoutineWrite)?.body ?? "")).toEqual({
      title: "Morning run",
      minutes: 0,
      weekdays: [1, 2, 3, 4, 5, 6, 7],
      categoryId: null,
    });

    await user.press(screen.getByRole("button", { name: "Pause Morning run" }));
    expect(await screen.findByText("1 routine · 1 paused")).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Resume Morning run" }));
    expect(await screen.findByText("1 routine")).toBeOnTheScreen();
  });

  it("deletes a routine after asking, and keeps it with the reason when that fails", async () => {
    let isRefusing = true;
    const { day } = await renderToday([makeRoutine()], (request) =>
      isRoutineWrite(request) && isRefusing
        ? problem(500, "Internal Server Error", "Something went wrong on our side.")
        : undefined,
    );
    await showRoutines();
    const user = userEvent.setup();
    const alert = answerAlerts("Delete", "Delete");

    await user.press(screen.getByRole("button", { name: "Delete Morning run" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong on our side.");
    expect(alert).toHaveBeenCalledWith(
      "Delete the Morning run routine?",
      "Activities it already added stay.",
      expect.anything(),
    );

    isRefusing = false;
    await user.press(screen.getByRole("button", { name: "Delete Morning run" }));

    expect(await screen.findByText(/^No routines yet/)).toBeOnTheScreen();
    expect(day.routines.size).toBe(0);
    expect(screen.getByRole("checkbox", { name: "Morning run, 30m, routine" })).toBeOnTheScreen();
  });

  it("says when the routines cannot be loaded", async () => {
    await renderToday([], ({ path }) =>
      path === "/v1/routines" ? problem(500, "Server error", "Something broke.") : undefined,
    );

    expect(await screen.findByRole("alert")).toHaveTextContent("Something broke.");
  });
});
