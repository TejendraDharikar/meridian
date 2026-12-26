import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { GymScreen } from "@/features/gym/components/gym-screen";
import { countDeviceDrafts } from "@/lib/device-drafts";
import { apiUrl } from "@tests/support/api-url";
import { ANY_CLIENT_ID } from "@tests/support/client-id";
import { useFakeGymApi } from "@tests/support/fake-gym-api";
import { todayInTimeZone } from "@/lib/calendar-date";
import { useFakeMetricApi } from "@tests/support/fake-metric-api";
import { makeEntry, makeMetric } from "@tests/support/metric-fixtures";
import { PROBLEM_HEADERS, problem, TEST_USER } from "@tests/support/fixtures";
import { makeExercise, makeTemplate, makeWorkout, strengthSet } from "@tests/support/gym-fixtures";
import { server } from "@tests/support/msw-server";
import { renderWithProviders } from "@tests/support/render-with-providers";

const bench = makeExercise();
const squat = makeExercise({ name: "Squat", muscleGroup: "LEGS" });
const pushDay = makeTemplate({ exercises: [{ exerciseId: bench.id, setCount: 2 }] });
const benchProgress = {
  lastWorkout: { date: "2026-11-20", sets: [strengthSet(8, 60_000)] },
  records: {
    heaviestWeightGrams: 60_000,
    bestOneRepMaxGrams: 76_000,
    mostReps: 8,
    longestSeconds: null,
    farthestMeters: null,
  },
};

async function startPushDay() {
  const user = userEvent.setup();
  await user.click(await screen.findByRole("button", { name: "Start Push day" }));
  // The suggestions arrive with the exercise's progress.
  await screen.findByText(/^Last time/);
  return user;
}

describe("GymScreen: training", () => {
  it("repeats last time's set with one tick and saves only ticked sets", async () => {
    const { savedWorkouts } = useFakeGymApi({
      exercises: [bench],
      templates: [pushDay],
      progress: { [bench.id]: benchProgress },
    });
    renderWithProviders(<GymScreen />);
    const user = await startPushDay();

    await user.click(screen.getByRole("checkbox", { name: "Bench press set 1 done" }));
    expect(screen.getByLabelText("Bench press set 1 Reps")).toHaveValue("8");
    expect(screen.getByLabelText("Bench press set 1 kg")).toHaveValue("60");
    expect(screen.getByRole("timer")).toHaveTextContent(/^Rest 1:(30|29)$/);

    await user.click(screen.getByRole("button", { name: "Finish workout" }));

    expect(await screen.findByText("Workout saved. Well done!")).toBeInTheDocument();
    expect(savedWorkouts).toEqual([
      expect.objectContaining({
        id: ANY_CLIENT_ID,
        name: "Push day",
        exercises: [{ exerciseId: bench.id, sets: [strengthSet(8, 60_000)] }],
      }),
    ]);
    expect(countDeviceDrafts()).toBe(0);
    expect(await screen.findByRole("article", { name: /^Push day on/ })).toBeInTheDocument();
  });

  it("celebrates a set that beats the record", async () => {
    useFakeGymApi({
      exercises: [bench],
      templates: [pushDay],
      progress: { [bench.id]: benchProgress },
    });
    renderWithProviders(<GymScreen />);
    const user = await startPushDay();

    await user.type(screen.getByLabelText("Bench press set 1 kg"), "62.5");
    await user.click(screen.getByRole("checkbox", { name: "Bench press set 1 done" }));
    expect(screen.getByText("New record: 62.5 kg")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Finish workout" }));
    expect(await screen.findByText("New records!")).toBeInTheDocument();
    expect(screen.getByText("Bench press: 62.5 kg")).toBeInTheDocument();
  });

  it("times a set with the stopwatch, and ticking it stops the clock", async () => {
    const { savedWorkouts } = useFakeGymApi({
      exercises: [bench],
      templates: [pushDay],
      progress: { [bench.id]: benchProgress },
    });
    renderWithProviders(<GymScreen />);
    const user = await startPushDay();

    await user.click(screen.getByRole("button", { name: "Time Bench press set 1" }));
    expect(screen.getByRole("timer", { name: "Bench press set 1 time" })).toBeInTheDocument();
    await user.click(screen.getByRole("checkbox", { name: "Bench press set 1 done" }));
    expect(screen.getByLabelText("Bench press set 1 time")).toHaveValue("0:01");

    await user.type(screen.getByLabelText("Bench press set 2 time"), "soon");
    await user.click(screen.getByRole("checkbox", { name: "Bench press set 2 done" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Enter the time like 45 or 1:30");

    await user.click(screen.getByRole("button", { name: "Finish workout" }));
    await screen.findByText("Workout saved. Well done!");
    expect(savedWorkouts).toEqual([
      expect.objectContaining({
        exercises: [
          { exerciseId: bench.id, sets: [{ ...strengthSet(8, 60_000), durationSeconds: 1 }] },
        ],
      }),
    ]);
  });

  it("refuses to tick a set without numbers, or to finish without a ticked set", async () => {
    const { savedWorkouts } = useFakeGymApi({ exercises: [bench] });
    renderWithProviders(<GymScreen />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Start empty workout" }));
    await user.selectOptions(screen.getByLabelText("Add an exercise"), "Bench press");

    await user.click(screen.getByRole("checkbox", { name: "Bench press set 1 done" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Enter reps and weight");
    expect(screen.getByRole("checkbox", { name: "Bench press set 1 done" })).not.toBeChecked();

    await user.click(screen.getByRole("button", { name: "Finish workout" }));
    expect(screen.getByText("Tick at least one set first.")).toBeInTheDocument();
    expect(savedWorkouts).toEqual([]);
  });

  it("marks a ticked set that was cleared, and does not save it", async () => {
    const { savedWorkouts } = useFakeGymApi({
      exercises: [bench],
      templates: [pushDay],
      progress: { [bench.id]: benchProgress },
    });
    renderWithProviders(<GymScreen />);
    const user = await startPushDay();
    await user.click(screen.getByRole("checkbox", { name: "Bench press set 1 done" }));

    await user.clear(screen.getByLabelText("Bench press set 1 Reps"));
    expect(screen.getByText("Enter reps and weight")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Finish workout" }));

    expect(screen.getByText("Fix the sets marked in red first.")).toBeInTheDocument();
    expect(savedWorkouts).toEqual([]);
  });

  it("keeps the workout in progress when the app is closed and opened again", async () => {
    useFakeGymApi({
      exercises: [bench],
      templates: [pushDay],
      progress: { [bench.id]: benchProgress },
    });
    const { unmount } = renderWithProviders(<GymScreen />);
    const user = await startPushDay();
    await user.click(screen.getByRole("checkbox", { name: "Bench press set 1 done" }));
    unmount();

    renderWithProviders(<GymScreen />);

    expect(await screen.findByRole("checkbox", { name: "Bench press set 1 done" })).toBeChecked();
  });

  it("keeps the workout when saving fails", async () => {
    useFakeGymApi({
      exercises: [bench],
      templates: [pushDay],
      progress: { [bench.id]: benchProgress },
    });
    server.use(
      http.post(apiUrl("/v1/workouts"), () =>
        HttpResponse.json(problem(500, "Server error"), { status: 500, headers: PROBLEM_HEADERS }),
      ),
    );
    renderWithProviders(<GymScreen />);
    const user = await startPushDay();
    await user.click(screen.getByRole("checkbox", { name: "Bench press set 1 done" }));
    await user.click(screen.getByRole("button", { name: "Finish workout" }));

    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Bench press set 1 done" })).toBeChecked();
    expect(countDeviceDrafts()).toBe(1);
  });

  it("asks before discarding", async () => {
    useFakeGymApi({ exercises: [bench] });
    renderWithProviders(<GymScreen />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Start empty workout" }));

    await user.click(screen.getByRole("button", { name: "Discard" }));
    expect(countDeviceDrafts()).toBe(1);
    await user.click(screen.getByRole("button", { name: "Discard workout" }));

    expect(countDeviceDrafts()).toBe(0);
    expect(screen.getByRole("button", { name: "Start empty workout" })).toBeInTheDocument();
  });

  it("lists past workouts and deletes one after asking", async () => {
    const workout = makeWorkout({
      volumeGrams: 480_000,
      exercises: [{ exerciseId: bench.id, sets: [strengthSet(8, 60_000)] }],
    });
    useFakeGymApi({ exercises: [bench], workouts: [workout] });
    renderWithProviders(<GymScreen />);
    const user = userEvent.setup();
    const card = await screen.findByRole("article", { name: "Push day on Fri 27 Nov" });
    expect(within(card).getByText("Fri 27 Nov · 45m · 480 kg lifted")).toBeInTheDocument();
    expect(within(card).getByText("8 × 60 kg")).toBeInTheDocument();

    await user.click(within(card).getByRole("button", { name: /^Delete/ }));
    await user.click(screen.getByRole("button", { name: "Delete" }));

    expect(await screen.findByText(/No workouts yet/)).toBeInTheDocument();
  });

  it("shows an error with a retry when the exercises cannot be loaded", async () => {
    useFakeGymApi();
    server.use(http.get(apiUrl("/v1/exercises"), () => HttpResponse.error()));
    renderWithProviders(<GymScreen />);

    expect(await screen.findByText(/We could not load your exercises/)).toBeInTheDocument();
  });
});

describe("GymScreen: progress and exercises", () => {
  it("draws weekly totals, muscle groups and one exercise's progress", async () => {
    const weight = makeMetric({ name: "Weight", unit: "kg" });
    useFakeMetricApi({
      metrics: [weight],
      entries: [
        makeEntry({ metricId: weight.id, date: todayInTimeZone(TEST_USER.timeZone), value: 80 }),
      ],
    });
    useFakeGymApi({
      exercises: [bench, squat],
      progress: {
        [bench.id]: {
          ...benchProgress,
          points: [
            {
              workoutId: "w1",
              date: "2026-11-20",
              topWeightGrams: 60_000,
              volumeGrams: 480_000,
              totalReps: 8,
              totalSeconds: 0,
              totalMeters: 0,
            },
          ],
        },
      },
      trend: {
        weeks: [
          { weekStart: "2026-11-16", workouts: 3, minutes: 120, sets: 30, volumeGrams: 5_000_000 },
          { weekStart: "2026-11-23", workouts: 1, minutes: 40, sets: 8, volumeGrams: 900_000 },
        ],
        muscleGroups: [
          { muscleGroup: "LEGS", sets: 20 },
          { muscleGroup: "CHEST", sets: 1 },
        ],
      },
    });
    renderWithProviders(<GymScreen />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("radio", { name: "Progress" }));

    expect(
      await screen.findByRole("img", {
        name: "Weight lifted per week: highest 5,000 kg, 16 Nov – 22 Nov",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: "Workouts per week: highest 3 workouts, 16 Nov – 22 Nov" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: "Sets per week: highest 30 sets, 16 Nov – 22 Nov" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: "Sets per muscle group: Chest 5%, Legs 95%" }),
    ).toBeInTheDocument();
    expect(screen.getByText("20 sets")).toBeInTheDocument();
    expect(screen.getByText("1 set")).toBeInTheDocument();
    expect(
      await screen.findByRole("img", {
        name: "Bench press: heaviest set per workout: highest 60 kg, Fri 20 Nov",
      }),
    ).toBeInTheDocument();

    // 76 kg for one rep, at a body weight of 80 kg.
    expect(await screen.findByText("0.95×")).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Exercise"), "Squat");
    expect(await screen.findByText(/Not trained yet/)).toBeInTheDocument();
  });

  it("keeps an exercise's usual sets and reps, and starts a workout with them", async () => {
    useFakeGymApi({ exercises: [bench, squat] });
    renderWithProviders(<GymScreen />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("radio", { name: "Exercises" }));
    await user.click(await screen.findByRole("button", { name: "Edit Bench press" }));
    const form = within(screen.getByRole("form", { name: "Edit Bench press" }));

    await user.type(form.getByLabelText("Sets"), "4");
    await user.type(form.getByLabelText("Reps"), "0");
    await user.click(form.getByRole("button", { name: "Save exercise" }));
    expect(form.getByText("Enter 1 to 1000")).toBeInTheDocument();

    await user.clear(form.getByLabelText("Reps"));
    await user.type(form.getByLabelText("Reps"), "8");
    await user.click(form.getByRole("button", { name: "Save exercise" }));
    expect(await screen.findByText(/4 × 8/)).toBeInTheDocument();

    await user.click(screen.getByRole("radio", { name: "Train" }));
    await user.click(await screen.findByRole("button", { name: "Start empty workout" }));
    await user.selectOptions(screen.getByLabelText("Add an exercise"), "Bench press");
    expect(
      await screen.findAllByRole("checkbox", { name: /^Bench press set \d+ done$/ }),
    ).toHaveLength(4);
  });

  it("says why an exercise in use cannot be deleted", async () => {
    useFakeGymApi({ exercises: [bench, squat], usedExerciseIds: [bench.id] });
    renderWithProviders(<GymScreen />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("radio", { name: "Exercises" }));

    await user.click(await screen.findByRole("button", { name: "Delete Bench press" }));
    await user.click(screen.getByRole("button", { name: "Delete" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/used in a workout/);
    await user.click(screen.getByRole("button", { name: "Keep it" }));

    await user.click(screen.getByRole("button", { name: "Delete Squat" }));
    await user.click(screen.getByRole("button", { name: "Delete" }));
    await waitFor(() => {
      expect(screen.queryByRole("button", { name: "Delete Squat" })).not.toBeInTheDocument();
    });
  });
});
