import { onlineManager } from "@tanstack/react-query";
import { act, screen, userEvent, waitFor } from "@testing-library/react-native";
import { GymScreen } from "@/features/gym/gym-screen";
import { addDays, todayInTimeZone } from "@/lib/dates";
import { WORKOUT_DRAFT_KEY } from "@/lib/device-record";
import { answerAlerts } from "@tests/support/alerts";
import { problem, USER } from "@tests/support/api-data";
import { createFakeDeviceStorage } from "@tests/support/device-storage";
import type { SentRequest } from "@tests/support/fake-fetch";
import { createFakeGym } from "@tests/support/fake-gym";
import { makeExercise, makeTemplate, makeWorkout, strengthSet } from "@tests/support/gym-fixtures";
import { renderScreen } from "@tests/support/render";
import { makeSession } from "@tests/support/session";

const TODAY = todayInTimeZone(USER.timeZone);
const BENCH = makeExercise();
const PUSH_DAY = makeTemplate({ exercises: [{ exerciseId: BENCH.id, setCount: 2 }] });
const PROGRESS = {
  [BENCH.id]: {
    lastWorkout: { date: "2026-11-20", sets: [strengthSet(8, 60_000)] },
    records: {
      heaviestWeightGrams: 60_000,
      bestOneRepMaxGrams: 76_000,
      mostReps: 8,
      longestSeconds: null,
      farthestMeters: null,
    },
  },
};

const tick = (set: number) =>
  screen.getByRole("checkbox", { name: `Bench press set ${String(set)} done` });
const button = (name: string | RegExp) => screen.getByRole("button", { name });

function fakeGym(override?: (request: SentRequest) => Response | undefined) {
  return createFakeGym({ exercises: [BENCH], templates: [PUSH_DAY], progress: PROGRESS }, override);
}

async function renderGym(
  fake: ReturnType<typeof createFakeGym>,
  deviceStorage = createFakeDeviceStorage(),
) {
  const app = await renderScreen(<GymScreen />, {
    session: makeSession(),
    answer: fake.answer,
    deviceStorage,
  });
  return { ...app, user: userEvent.setup(), deviceStorage };
}

async function startPushDay(fake = fakeGym()) {
  const app = await renderGym(fake);
  await app.user.press(await screen.findByRole("button", { name: "Start Push day" }));
  // The suggestions arrive with the exercise's progress.
  await screen.findByText(/^Last time/);
  return app;
}

async function setOnline(isOnline: boolean) {
  await act(() => {
    onlineManager.setOnline(isOnline);
  });
}

afterEach(() => {
  jest.restoreAllMocks();
  onlineManager.setOnline(true);
});

describe("Gym: training", () => {
  it("repeats last time's set with one tick and saves only ticked sets", async () => {
    const fake = fakeGym();
    const { user, deviceStorage } = await startPushDay(fake);

    await user.press(tick(1));
    expect(screen.getByLabelText("Bench press set 1 Reps")).toHaveDisplayValue("8");
    expect(screen.getByLabelText("Bench press set 1 kg")).toHaveDisplayValue("60");
    expect(screen.getByText(/^Rest 1:(30|29)$/)).toBeOnTheScreen();
    await user.press(button("Finish workout"));

    expect(await screen.findByText("Workout done. Well done!")).toBeOnTheScreen();
    expect([...fake.workouts.values()]).toEqual([
      expect.objectContaining({
        name: "Push day",
        date: TODAY,
        exercises: [{ exerciseId: BENCH.id, sets: [strengthSet(8, 60_000)] }],
      }),
    ]);
    await waitFor(() => {
      expect(deviceStorage.items.has(WORKOUT_DRAFT_KEY)).toBe(false);
    });
    expect(await screen.findByRole("button", { name: "Edit Push day, Today" })).toBeOnTheScreen();
  });

  it("celebrates a set that beats the record", async () => {
    const { user } = await startPushDay();

    await user.type(screen.getByLabelText("Bench press set 1 kg"), "62.5");
    await user.press(tick(1));
    expect(screen.getByText("New record: 62.5 kg")).toBeOnTheScreen();

    await user.press(button("Finish workout"));
    expect(await screen.findByText("New records!")).toBeOnTheScreen();
    expect(screen.getByText("Bench press: 62.5 kg")).toBeOnTheScreen();
  });

  it("refuses to tick a set without numbers, or to finish without a ticked set", async () => {
    const fake = createFakeGym({ exercises: [BENCH] });
    const { user } = await renderGym(fake);
    await user.press(await screen.findByRole("button", { name: "Start empty workout" }));
    await user.press(button("Add exercise"));
    await user.press(button("Add Bench press"));

    await user.press(tick(1));
    expect(screen.getByText("Enter reps and weight")).toBeOnTheScreen();
    expect(tick(1)).not.toBeChecked();
    await user.press(button("Finish workout"));

    expect(screen.getByText("Tick at least one set first.")).toBeOnTheScreen();
    expect(fake.workouts.size).toBe(0);
  });

  it("keeps the workout in progress when the app is closed and opened again", async () => {
    const fake = fakeGym();
    const { user, deviceStorage } = await startPushDay(fake);
    await user.press(tick(1));
    await screen.unmount();

    await renderGym(fake, deviceStorage);

    expect(
      await screen.findByRole("checkbox", { name: "Bench press set 1 done", checked: true }),
    ).toBeOnTheScreen();
  });

  it("forgets the workout in progress with the rest of the phone's data", async () => {
    const { user, deviceStorage, savedData } = await startPushDay();
    await user.press(tick(1));
    await waitFor(() => {
      expect(deviceStorage.items.has(WORKOUT_DRAFT_KEY)).toBe(true);
    });

    await act(() => savedData.forget());

    expect(deviceStorage.items.has(WORKOUT_DRAFT_KEY)).toBe(false);
  });

  it("asks before discarding", async () => {
    const { user } = await startPushDay();

    answerAlerts("Keep going", "Discard");
    await user.press(button("Discard"));
    expect(button("Finish workout")).toBeOnTheScreen();
    await user.press(button("Discard"));

    expect(await screen.findByRole("button", { name: "Start empty workout" })).toBeOnTheScreen();
  });

  it("keeps the workout when the server refuses it", async () => {
    const fake = fakeGym((request) =>
      request.method === "POST" ? problem(400, "Bad Request", "That is not valid.") : undefined,
    );
    const { user } = await startPushDay(fake);
    await user.press(tick(1));
    await user.press(button("Finish workout"));

    expect(await screen.findByText("That is not valid.")).toBeOnTheScreen();
    expect(tick(1)).toBeChecked();
  });
});

describe("Gym: offline", () => {
  it("queues a finished workout and sends it once back online", async () => {
    const fake = fakeGym();
    const { user } = await startPushDay(fake);
    await setOnline(false);

    await user.press(tick(1));
    await user.press(button("Finish workout"));

    expect(await screen.findByText("Today · 1 set · Waiting to send")).toBeOnTheScreen();
    expect(screen.getByText(/^1 change waiting to send/)).toBeOnTheScreen();
    expect(fake.workouts.size).toBe(0);

    await setOnline(true);

    await waitFor(() => {
      expect(screen.queryByText(/Waiting to send/)).not.toBeOnTheScreen();
    });
    expect(fake.workouts.size).toBe(1);
    expect(screen.getByRole("button", { name: "Edit Push day, Today" })).toBeOnTheScreen();
  });

  it("sends a workout finished offline after the app was closed", async () => {
    const fake = fakeGym();
    const { user, deviceStorage } = await startPushDay(fake);
    await setOnline(false);
    await user.press(tick(1));
    await user.press(button("Finish workout"));
    await waitFor(() => {
      expect(JSON.stringify([...deviceStorage.items])).toContain("createWorkout");
    });
    await screen.unmount();
    onlineManager.setOnline(true);

    await renderGym(fake, deviceStorage);

    await waitFor(() => {
      expect(fake.workouts.size).toBe(1);
    });
  });
});

describe("Gym: history", () => {
  const workout = makeWorkout({
    date: addDays(TODAY, -1),
    volumeGrams: 480_000,
    exercises: [{ exerciseId: BENCH.id, sets: [strengthSet(8, 60_000), strengthSet(8, 60_000)] }],
  });

  it("edits a past workout", async () => {
    const fake = createFakeGym({ exercises: [BENCH], workouts: [workout] });
    const { user } = await renderGym(fake);
    expect(await screen.findByText("Yesterday · 45m · 480 kg lifted")).toBeOnTheScreen();

    await user.press(button("Edit Push day, Yesterday"));
    await user.press(button("Remove Bench press set 2"));
    await user.press(button("Save changes"));

    expect(
      await screen.findByRole("button", { name: "Edit Push day, Yesterday" }),
    ).toBeOnTheScreen();
    expect(fake.workouts.get(workout.id)?.exercises[0]?.sets).toEqual([strengthSet(8, 60_000)]);
    expect(screen.queryByText("Workout done. Well done!")).not.toBeOnTheScreen();
  });

  it("deletes one after asking", async () => {
    const fake = createFakeGym({ exercises: [BENCH], workouts: [workout] });
    const { user } = await renderGym(fake);
    answerAlerts("Delete");

    await user.press(await screen.findByRole("button", { name: "Delete Push day, Yesterday" }));

    expect(await screen.findByText(/^No workouts yet/)).toBeOnTheScreen();
  });
});

describe("Gym: rest alarm", () => {
  const RING = "rest:end";

  it("rings at the end of the rest, and is cancelled when the rest is skipped", async () => {
    const { user, reminders, alarms } = await startPushDay();
    await act(() => {
      reminders.change({ rest: true });
    });
    await user.press(tick(1));

    await waitFor(() => {
      expect(alarms.scheduled.get(RING)).toMatchObject({ title: "Rest over", isUrgent: true });
    });
    await user.press(button("Skip rest"));

    await waitFor(() => {
      expect(alarms.scheduled.has(RING)).toBe(false);
    });
  });

  it("sets none while the reminder is off", async () => {
    const { user, alarms } = await startPushDay();
    await user.press(tick(1));
    await screen.findByRole("button", { name: "Skip rest" });

    expect(alarms.scheduled.size).toBe(0);
  });
});
