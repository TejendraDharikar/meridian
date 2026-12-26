import { screen, userEvent, waitFor } from "@testing-library/react-native";
import { GymScreen } from "@/features/gym/gym-screen";
import { addDays, todayInTimeZone } from "@/lib/dates";
import { problem, USER } from "@tests/support/api-data";
import { EMPTY_BODY_PROFILE, FILLED_BODY_PROFILE } from "@tests/support/body-fixtures";
import { answerDatePicker } from "@tests/support/date-picker";
import { createFakeBody } from "@tests/support/fake-body";
import { makeExercise } from "@tests/support/gym-fixtures";
import { makeEntry, makeMetric } from "@tests/support/metric-fixtures";
import { renderScreen } from "@tests/support/render";
import { makeSession } from "@tests/support/session";

const TODAY = todayInTimeZone(USER.timeZone);
const WEIGHT = makeMetric({ name: "Weight", unit: "kg" });
/** Down half a kilogram a week to 77 kg today. */
const WEIGHT_ENTRIES = [3, 2, 1, 0].map((week) =>
  makeEntry({ metricId: WEIGHT.id, date: addDays(TODAY, -7 * week), value: 77 + week / 2 }),
);
const TRACKED = { profile: FILLED_BODY_PROFILE, metrics: [WEIGHT], entries: WEIGHT_ENTRIES };

const button = (name: string) => screen.getByRole("button", { name });

async function openView(fake: ReturnType<typeof createFakeBody>, view = "Body") {
  await renderScreen(<GymScreen />, { session: makeSession(), answer: fake.answer });
  const user = userEvent.setup();
  await screen.findByRole("button", { name: "Start empty workout" });
  await user.press(screen.getByRole("radio", { name: view }));
  return user;
}

afterEach(() => {
  jest.restoreAllMocks();
});

describe("Gym: body", () => {
  it("shows the weight, its trend, when the goal comes within reach, and the numbers", async () => {
    await openView(createFakeBody(TRACKED));

    expect(await screen.findByText("77 kg")).toBeOnTheScreen();
    expect(screen.getByText(/^Your trend is 0\.5 kg a week down\./)).toBeOnTheScreen();
    expect(
      screen.getByLabelText(/^Weight: 4 days logged, from 77 kg to 78\.5 kg/),
    ).toBeOnTheScreen();
    expect(
      screen.getByLabelText("Body mass index (BMI): 25.1. Above the healthy range"),
    ).toBeOnTheScreen();
    expect(
      screen.getByLabelText(/^Suggested food a day: .* To lose weight slowly$/),
    ).toBeOnTheScreen();
    expect(screen.getByText(/not medical advice/)).toBeOnTheScreen();
  });

  it("starts with nothing, says what to add, and saves the details in small units", async () => {
    const fake = createFakeBody({ profile: EMPTY_BODY_PROFILE });
    const user = await openView(fake);
    answerDatePicker({ year: 1996, month: 5, day: 10 });

    expect(
      await screen.findByText(
        "Add your weight, height, birth date, sex and activity level to see your numbers.",
      ),
    ).toBeOnTheScreen();
    await user.type(screen.getByLabelText("Height (cm)"), "172,5");
    await user.press(button("Birth date, Not set"));
    await user.press(screen.getByRole("radio", { name: "Female" }));
    await user.type(screen.getByLabelText("Goal weight (kg)"), "61.5");
    await user.press(button("Save details"));

    expect(await screen.findByLabelText("Height: 172.5 cm")).toBeOnTheScreen();
    expect(screen.getByLabelText("Birth date: 10 May 1996")).toBeOnTheScreen();
    expect(fake.profile()).toEqual({
      heightMillimeters: 1725,
      birthDate: "1996-05-10",
      sex: "FEMALE",
      activityLevel: null,
      goalWeightGrams: 61_500,
    });
  });

  it("explains impossible details and sends nothing", async () => {
    const fake = createFakeBody({ profile: EMPTY_BODY_PROFILE });
    const user = await openView(fake);
    await user.type(await screen.findByLabelText("Height (cm)"), "1.72");
    await user.type(screen.getByLabelText("Goal weight (kg)"), "abc");
    await user.press(button("Save details"));

    expect(screen.getByText("Enter a height from 50 to 250 cm")).toBeOnTheScreen();
    expect(screen.getByText("Enter a weight from 20 to 400 kg")).toBeOnTheScreen();
    expect(fake.profile()).toEqual(EMPTY_BODY_PROFILE);
  });

  it("keeps the form open with the reason when saving fails", async () => {
    const fake = createFakeBody({ profile: EMPTY_BODY_PROFILE }, ({ method, path }) =>
      method === "PUT" && path === "/v1/body-profile"
        ? problem(500, "Internal Server Error", "Something went wrong on our side.")
        : undefined,
    );
    const user = await openView(fake);
    await user.type(await screen.findByLabelText("Height (cm)"), "172");
    await user.press(button("Save details"));

    expect(await screen.findByText("Something went wrong on our side.")).toBeOnTheScreen();
    expect(screen.getByLabelText("Height (cm)")).toHaveDisplayValue("172");
  });

  it("starts tracking weight and a measurement as ordinary metrics, and logs them", async () => {
    const fake = createFakeBody({ profile: FILLED_BODY_PROFILE });
    const user = await openView(fake);
    await user.press(await screen.findByRole("button", { name: "Start tracking weight" }));
    await user.type(await screen.findByLabelText("Today's Weight"), "77");
    await user.press(button("Log Weight"));
    expect(await screen.findByText("77 kg")).toBeOnTheScreen();

    await user.press(button("Add waist"));
    await user.type(await screen.findByLabelText("Today's Waist"), "85");
    await user.press(button("Log Waist"));
    expect(
      await screen.findByLabelText("Waist compared with height: 0.49. In the healthy range"),
    ).toBeOnTheScreen();
    expect([...fake.metrics.values()].map(({ name, unit }) => [name, unit])).toEqual([
      ["Weight", "kg"],
      ["Waist", "cm"],
    ]);
  });

  it("warns about a goal below the healthy range instead of suggesting less food", async () => {
    await openView(
      createFakeBody({ ...TRACKED, profile: { ...FILLED_BODY_PROFILE, goalWeightGrams: 45_000 } }),
    );
    expect(await screen.findByText(/below the healthy range for your height/)).toBeOnTheScreen();
    expect(screen.getByText("To keep your weight")).toBeOnTheScreen();
  });

  it("shows a child no adult formulas", async () => {
    await openView(
      createFakeBody({ ...TRACKED, profile: { ...FILLED_BODY_PROFILE, birthDate: "2012-01-01" } }),
    );
    expect(await screen.findByText(/only for adults/)).toBeOnTheScreen();
    expect(screen.queryByText("Body mass index (BMI)")).not.toBeOnTheScreen();
  });

  it("says when the details could not load", async () => {
    await openView(
      createFakeBody(TRACKED, ({ path }) =>
        path === "/v1/body-profile"
          ? problem(500, "Internal Server Error", "Something went wrong on our side.")
          : undefined,
      ),
    );
    expect(await screen.findByText("Something went wrong on our side.")).toBeOnTheScreen();
    expect(screen.queryByText("Your numbers")).not.toBeOnTheScreen();
  });

  it("compares the best lift with the body weight, but not on a bodyweight exercise", async () => {
    const bench = makeExercise();
    const pullUp = makeExercise({ name: "Pull-up", kind: "BODYWEIGHT" });
    const progress = {
      records: {
        heaviestWeightGrams: 60_000,
        bestOneRepMaxGrams: 77_000,
        mostReps: 8,
        longestSeconds: null,
        farthestMeters: null,
      },
      points: [
        {
          workoutId: "w1",
          date: TODAY,
          topWeightGrams: 60_000,
          volumeGrams: 480_000,
          totalReps: 8,
          totalSeconds: 0,
          totalMeters: 0,
        },
      ],
    };
    const user = await openView(
      createFakeBody({
        ...TRACKED,
        gym: {
          exercises: [bench, pullUp],
          progress: { [bench.id]: progress, [pullUp.id]: progress },
        },
      }),
      "Progress",
    );
    expect(await screen.findByLabelText("One-rep max for your weight 1.00×")).toBeOnTheScreen();

    await user.press(button("Change exercise"));
    await user.press(button("Show Pull-up"));
    await waitFor(() => {
      expect(screen.getByLabelText("Heaviest 60 kg")).toBeOnTheScreen();
    });
    expect(screen.queryByText("One-rep max for your weight")).not.toBeOnTheScreen();
  });
});
