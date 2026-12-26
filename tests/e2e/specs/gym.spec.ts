import { expect, test, type Page } from "@playwright/test";
import { signUp, uniqueEmail } from "../support/accounts.js";
import { expectNoAccessibilityViolations } from "../support/accessibility.js";
import { addDemoData } from "../support/demo-data.js";
import { openScreen } from "../support/navigation.js";

async function chooseView(page: Page, view: string) {
  await page.getByRole("radio", { name: view }).check({ force: true });
}

test("gym: make a template, train with it, beat a record and see it in the charts", async ({
  page,
  request,
}, testInfo) => {
  // The finished screens are photographed and scanned, so nothing may be half faded in.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await signUp(page, request, uniqueEmail(testInfo));
  await addDemoData(page);
  await openScreen(page, "Gym");

  await page.getByRole("button", { name: "New template" }).click();
  const form = page.getByRole("form", { name: "New template" });
  await form.getByLabel("Template name").fill("Quick push");
  await form.getByLabel("Add an exercise").selectOption({ label: "Bench press" });
  await form.getByRole("button", { name: "Fewer sets of Bench press" }).click();
  await form.getByLabel("Reps per set of Bench press").fill("8");
  await form.getByLabel("Time per set of Bench press").fill("0:45");
  await form.getByRole("button", { name: "Save template" }).click();
  const quickPush = page.getByRole("list", { name: "Templates" }).getByRole("listitem");
  await expect(quickPush.filter({ hasText: "2 × 8 · 0:45" }).first()).toBeVisible();
  await page.getByRole("button", { name: "Start Quick push" }).click();

  // A blank set repeats last time with one tick; the second one is heavier than ever.
  const bench = page.getByRole("article", { name: "Bench press" });
  await expect(bench.getByText(/^Last time .*8 × 60 kg/)).toBeVisible();
  await bench.getByRole("checkbox", { name: "Bench press set 1 done" }).click();
  await expect(bench.getByLabel("Bench press set 1 kg")).toHaveValue("60");
  await expect(page.getByRole("timer")).toContainText("Rest 1:");
  await bench.getByRole("button", { name: "Time Bench press set 2" }).click();
  await expect(bench.getByRole("timer", { name: "Bench press set 2 time" })).toBeVisible();
  await bench.getByRole("button", { name: "Stop timing Bench press set 2" }).click();
  await expect(bench.getByLabel("Bench press set 2 time")).toHaveValue(/^0:\d\d$/);
  await bench.getByLabel("Bench press set 2 kg").fill("65");
  await bench.getByRole("checkbox", { name: "Bench press set 2 done" }).click();
  await expect(bench.getByText("New record: 65 kg")).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("gym-active.png"), fullPage: true });
  await expectNoAccessibilityViolations(page, "Gym, workout in progress");

  // The workout is kept on the device, so closing the page between sets loses nothing.
  await page.reload();
  await expect(bench.getByRole("checkbox", { name: "Bench press set 2 done" })).toBeChecked();
  await page.getByRole("button", { name: "Skip rest" }).click();
  await page.getByRole("button", { name: "Finish workout" }).click();
  await expect(page.getByText("Bench press: 65 kg")).toBeVisible();
  const history = page.getByRole("list", { name: "Workouts" });
  await expect(history.getByRole("article")).toHaveCount(2);
  await page.screenshot({ path: testInfo.outputPath("gym-train.png"), fullPage: true });

  await chooseView(page, "Progress");
  await expect(page.getByRole("img", { name: /^Weight lifted per week: highest/ })).toBeVisible();
  await expect(page.getByRole("img", { name: /^Sets per week: highest/ })).toBeVisible();
  await expect(page.getByRole("img", { name: /^Sets per muscle group: Chest/ })).toBeVisible();
  await page.getByLabel("Exercise", { exact: true }).selectOption({ label: "Bench press" });
  await expect(
    page.getByRole("img", { name: /^Bench press: heaviest set per workout: highest 65 kg/ }),
  ).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("gym-progress.png"), fullPage: true });
  await expectNoAccessibilityViolations(page, "Gym, progress");
});

test("gym: edit and delete a workout, and manage exercises", async ({
  page,
  request,
}, testInfo) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await signUp(page, request, uniqueEmail(testInfo));
  await addDemoData(page);
  await openScreen(page, "Gym");

  const workout = page.getByRole("list", { name: "Workouts" }).getByRole("article");
  await workout.getByRole("button", { name: /^Edit Push day/ }).click();
  await page.getByLabel("Workout name").fill("Heavy push");
  await page.getByRole("button", { name: "Remove Bench press set 3" }).click();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(workout.getByRole("heading", { name: "Heavy push" })).toBeVisible();
  await expect(workout.getByText("8 × 60 kg, 8 × 60 kg", { exact: true })).toBeVisible();

  await chooseView(page, "Exercises");
  await page.getByRole("button", { name: "Delete Bench press" }).click();
  const confirmation = page.getByRole("group", { name: "Delete Bench press?" });
  await confirmation.getByRole("button", { name: "Delete" }).click();
  await expect(confirmation.getByRole("alert")).toBeVisible();
  await confirmation.getByRole("button", { name: "Keep it" }).click();

  await page.getByRole("button", { name: "New exercise" }).click();
  const form = page.getByRole("form", { name: "New exercise" });
  await form.getByLabel("Name").fill("Hill sprints");
  await form.getByLabel("Kind").selectOption({ label: "Cardio" });
  await form.getByLabel("Muscle group").selectOption({ label: "Legs" });
  await form.getByLabel("Sets").fill("4");
  await form.getByLabel("Time").fill("2:00");
  await form.getByRole("button", { name: "Save exercise" }).click();
  await expect(page.getByText("Hill sprints")).toBeVisible();
  await expect(page.getByText(/4 × 2m/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Edit Hill sprints" })).toBeVisible();

  await chooseView(page, "Train");
  await workout.getByRole("button", { name: /^Delete Heavy push/ }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByText(/No workouts yet/)).toBeVisible();
});
