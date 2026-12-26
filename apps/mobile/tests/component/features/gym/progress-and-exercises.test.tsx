import { screen, userEvent, waitFor } from "@testing-library/react-native";
import { GymScreen } from "@/features/gym/gym-screen";
import { answerAlerts } from "@tests/support/alerts";
import { createFakeGym } from "@tests/support/fake-gym";
import { makeExercise, strengthSet } from "@tests/support/gym-fixtures";
import { renderScreen } from "@tests/support/render";
import { makeSession } from "@tests/support/session";

const BENCH = makeExercise();
const SQUAT = makeExercise({ name: "Squat", muscleGroup: "LEGS" });
const TREND = {
  weeks: [
    { weekStart: "2026-11-16", workouts: 3, minutes: 120, sets: 30, volumeGrams: 5_000_000 },
    { weekStart: "2026-11-23", workouts: 1, minutes: 40, sets: 8, volumeGrams: 900_000 },
  ],
  muscleGroups: [
    { muscleGroup: "LEGS" as const, sets: 20 },
    { muscleGroup: "CHEST" as const, sets: 1 },
  ],
};

async function openView(fake: ReturnType<typeof createFakeGym>, view: string) {
  await renderScreen(<GymScreen />, { session: makeSession(), answer: fake.answer });
  const user = userEvent.setup();
  await screen.findByRole("button", { name: "Start empty workout" });
  await user.press(screen.getByRole("radio", { name: view }));
  return user;
}

afterEach(() => {
  jest.restoreAllMocks();
});

describe("Gym: progress", () => {
  it("shows weekly totals, muscle groups and one exercise's progress", async () => {
    const fake = createFakeGym({
      exercises: [BENCH, SQUAT],
      trend: TREND,
      progress: {
        [BENCH.id]: {
          lastWorkout: { date: "2026-11-20", sets: [strengthSet(8, 60_000)] },
          records: {
            heaviestWeightGrams: 60_000,
            bestOneRepMaxGrams: 76_000,
            mostReps: 8,
            longestSeconds: null,
            farthestMeters: null,
          },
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
    });
    const user = await openView(fake, "Progress");

    expect(screen.getByText("This week · 2 weeks in a row")).toBeOnTheScreen();
    expect(
      await screen.findByLabelText(
        "Workouts per week: 16 Nov – 22 Nov 3 workouts, 23 Nov – 29 Nov 1 workout",
      ),
    ).toBeOnTheScreen();
    expect(
      screen.getByLabelText("Sets per week: 16 Nov – 22 Nov 30 sets, 23 Nov – 29 Nov 8 sets"),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText("Sets per muscle group: 21 sets")).toBeOnTheScreen();
    expect(screen.getByLabelText("Legs, 20 sets, 95%")).toBeOnTheScreen();
    expect(screen.getByLabelText("Chest, 1 set, 5%")).toBeOnTheScreen();
    expect(await screen.findByLabelText("Heaviest 60 kg")).toBeOnTheScreen();
    expect(
      screen.getByLabelText("Bench press: heaviest set per workout: Fri 20 Nov 60 kg"),
    ).toBeOnTheScreen();

    await user.press(screen.getByRole("button", { name: "Change exercise" }));
    await user.press(screen.getByRole("radio", { name: "Legs" }));
    await user.press(screen.getByRole("button", { name: "Show Squat" }));
    expect(await screen.findByText(/^Not trained yet/)).toBeOnTheScreen();
  });
});

describe("Gym: exercises", () => {
  it("says why an exercise in use cannot be deleted, and deletes one that is not", async () => {
    const fake = createFakeGym({ exercises: [BENCH, SQUAT], usedExerciseIds: [BENCH.id] });
    const user = await openView(fake, "Exercises");
    answerAlerts("Delete", "Delete");

    await user.press(screen.getByRole("button", { name: "Delete Bench press" }));
    expect(await screen.findByText("This exercise is used in a workout.")).toBeOnTheScreen();

    await user.press(screen.getByRole("button", { name: "Delete Squat" }));
    await waitFor(() => {
      expect(screen.queryByText("Squat")).not.toBeOnTheScreen();
    });
    expect(screen.getByText("Bench press")).toBeOnTheScreen();
  });

  it("needs a name for a new exercise", async () => {
    const user = await openView(createFakeGym({ exercises: [BENCH] }), "Exercises");
    await user.press(screen.getByRole("button", { name: "New exercise" }));
    await user.press(screen.getByRole("button", { name: "Save exercise" }));

    expect(screen.getByText("Enter a name")).toBeOnTheScreen();
  });
});

describe("Gym: usual sets", () => {
  it("refuses a wrong number, then keeps the plan and starts a workout with it", async () => {
    const user = await openView(createFakeGym({ exercises: [BENCH] }), "Exercises");
    await user.press(screen.getByRole("button", { name: "Edit Bench press" }));
    await user.type(screen.getByLabelText("Sets"), "4");
    await user.type(screen.getByLabelText("Reps"), "0");
    await user.press(screen.getByRole("button", { name: "Save exercise" }));
    expect(screen.getByText("Enter 1 to 1000")).toBeOnTheScreen();

    await user.clear(screen.getByLabelText("Reps"));
    await user.type(screen.getByLabelText("Reps"), "8");
    await user.press(screen.getByRole("button", { name: "Save exercise" }));
    expect(await screen.findByText("Chest · Weights · 4 × 8")).toBeOnTheScreen();

    await user.press(screen.getByRole("radio", { name: "Train" }));
    await user.press(screen.getByRole("button", { name: "Start empty workout" }));
    await user.press(await screen.findByRole("button", { name: "Add exercise" }));
    await user.press(screen.getByRole("button", { name: "Add Bench press" }));
    expect(
      await screen.findAllByRole("checkbox", { name: /^Bench press set \d done$/ }),
    ).toHaveLength(4);
  });

  it("has no reps for cardio, and puts the plan in a new template", async () => {
    const run = makeExercise({ name: "Run", kind: "CARDIO", targetSets: 2, targetSeconds: 1200 });
    const user = await openView(createFakeGym({ exercises: [run] }), "Exercises");
    await user.press(screen.getByRole("button", { name: "Edit Run" }));
    expect(screen.queryByLabelText("Reps")).not.toBeOnTheScreen();

    await user.press(screen.getByRole("radio", { name: "Train" }));
    await user.press(screen.getByRole("button", { name: "New template" }));
    await user.press(screen.getByRole("button", { name: "Add Run" }));
    expect(screen.getByText("2 × 20m")).toBeOnTheScreen();
  });
});

describe("Gym: templates", () => {
  it("needs a name and an exercise, then shows the new template", async () => {
    const fake = createFakeGym({ exercises: [BENCH] });
    const user = await openView(fake, "Train");
    await user.press(screen.getByRole("button", { name: "New template" }));
    await user.press(screen.getByRole("button", { name: "Save template" }));
    expect(screen.getByText("Enter a name")).toBeOnTheScreen();
    expect(screen.getByText("Add at least one exercise.")).toBeOnTheScreen();

    await user.type(screen.getByLabelText("Template name"), "Quick push");
    await user.press(screen.getByRole("button", { name: "Add Bench press" }));
    await user.press(screen.getByRole("button", { name: "Fewer sets of Bench press" }));
    await user.press(screen.getByRole("button", { name: "Save template" }));

    expect(await screen.findByRole("button", { name: "Start Quick push" })).toBeOnTheScreen();
    expect(screen.getByText("Bench press 2 sets")).toBeOnTheScreen();
  });
});
