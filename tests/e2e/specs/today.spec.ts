import { expect, test, type Page } from "@playwright/test";
import { signUp, uniqueEmail } from "../support/accounts.js";
import { expectNoAccessibilityViolations } from "../support/accessibility.js";
import { kathmanduDay } from "../support/demo-data.js";

function activities(page: Page) {
  return page.getByRole("region", { name: "Activities" });
}

/** The tick box of one activity, found by its exact title. */
function activityCheckbox(page: Page, title: string) {
  return activities(page).getByRole("checkbox", { name: title, exact: true });
}

function progressRing(page: Page, done: number, total: number) {
  return page.getByRole("img", { name: `${String(done)} of ${String(total)} activities done` });
}

/** The add form opens from "New activity" and closes again after saving. */
async function openActivityForm(page: Page) {
  await page.getByRole("button", { name: "New activity" }).click();
  return page.getByRole("form", { name: "Add an activity" });
}

async function addActivity(page: Page, title: string, minutes: number, category?: string) {
  const form = await openActivityForm(page);
  await form.getByLabel("Title").fill(title);
  await form.getByLabel("Minutes").fill(String(minutes));
  if (category) await form.getByLabel("Category").selectOption({ label: category });
  await form.getByRole("button", { name: "Add activity" }).click();
  // The row shows while the save is still on its way; the form closes once it is saved.
  await expect(form).toHaveCount(0);
  await expect(activityCheckbox(page, title)).toBeVisible();
}

test("today: add, tick, edit and delete activities and move between days", async ({
  page,
  request,
}, testInfo) => {
  await signUp(page, request, uniqueEmail(testInfo));

  await expect(page.getByText("Nothing planned for this day yet")).toBeVisible();
  await expect(progressRing(page, 0, 0)).toBeVisible();

  // New accounts come with starter categories such as Exercise.
  await addActivity(page, "Morning run", 30, "Exercise");
  await addActivity(page, "Read", 20);
  await expect(activities(page).getByText("Exercise")).toBeVisible();
  await expect(progressRing(page, 0, 2)).toBeVisible();

  await activityCheckbox(page, "Morning run").check();
  await expect(progressRing(page, 1, 2)).toBeVisible();
  await page.reload();
  await expect(activityCheckbox(page, "Morning run")).toBeChecked();

  await activities(page).getByRole("button", { name: "Edit Read" }).click();
  const editForm = page.getByRole("form", { name: "Edit Read" });
  await editForm.getByLabel("Title").fill("Read a chapter");
  await editForm.getByRole("button", { name: "Save changes" }).click();
  await expect(activityCheckbox(page, "Read a chapter")).toBeVisible();

  await activities(page).getByRole("button", { name: "Delete Read a chapter" }).click();
  await activities(page).getByRole("button", { name: "Delete", exact: true }).click();
  await expect(activityCheckbox(page, "Read a chapter")).toHaveCount(0);
  await expect(progressRing(page, 1, 1)).toBeVisible();

  await page.getByRole("button", { name: "Previous day" }).click();
  await expect(page).toHaveURL(/\/today\?date=\d{4}-\d{2}-\d{2}$/);
  await expect(page.getByText("Nothing planned for this day yet")).toBeVisible();

  await page.getByRole("button", { name: "Today", exact: true }).click();
  await expect(page).toHaveURL(/\/today$/);
  await expect(activityCheckbox(page, "Morning run")).toBeChecked();
});

test("today: a blank title is caught before anything is sent", async ({
  page,
  request,
}, testInfo) => {
  await signUp(page, request, uniqueEmail(testInfo));

  const form = await openActivityForm(page);
  await form.getByRole("button", { name: "Add activity" }).click();

  await expect(page.getByText("Enter a title")).toBeVisible();
  await expect(page.getByText("Nothing planned for this day yet")).toBeVisible();
});

test("today: quick add plans the day from titles alone", async ({ page, request }, testInfo) => {
  await signUp(page, request, uniqueEmail(testInfo));

  const field = activities(page).getByLabel("New activity title");
  await field.fill("Call the bank");
  await field.press("Enter");
  await expect(activityCheckbox(page, "Call the bank")).toBeVisible();
  await expect(field).toHaveValue("");
  await expect(field).toBeFocused();
  await field.fill("Pay the electricity bill");
  await activities(page).getByRole("button", { name: "Add", exact: true }).click();

  await expect(activityCheckbox(page, "Pay the electricity bill")).toBeVisible();
  await expect(progressRing(page, 0, 2)).toBeVisible();
});

test("today: carry yesterday's unfinished activities over, or move one at a time", async ({
  page,
  request,
}, testInfo) => {
  await signUp(page, request, uniqueEmail(testInfo));
  for (const data of [
    { date: kathmanduDay(-1), title: "Call the bank" },
    { date: kathmanduDay(-1), title: "Water plants" },
    { date: kathmanduDay(-1), title: "Gym", isDone: true },
  ]) {
    expect((await page.request.post("/v1/activities", { data })).ok()).toBe(true);
  }
  await page.goto("/today");

  await expect(activities(page)).toContainText("2 not done yesterday: Call the bank, Water plants");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expectNoAccessibilityViolations(page, "Today with yesterday's leftovers");
  await activities(page).getByRole("button", { name: "Move to today", exact: true }).click();
  await expect(activityCheckbox(page, "Call the bank")).toBeVisible();
  await expect(activities(page)).not.toContainText("not done yesterday");

  await activities(page).getByRole("button", { name: "Move to tomorrow: Water plants" }).click();
  await expect(activityCheckbox(page, "Water plants")).toHaveCount(0);
  await page.getByRole("button", { name: "Next day" }).click();
  await expect(activityCheckbox(page, "Water plants")).toBeVisible();
});

test("today: a routine appears each day, and a deleted one stays deleted", async ({
  page,
  request,
}, testInfo) => {
  await signUp(page, request, uniqueEmail(testInfo));
  const routines = page.getByRole("region", { name: "Routines" });

  await routines.getByRole("button", { name: "Add a routine" }).click();
  const form = page.getByRole("form", { name: "Add a routine" });
  await form.getByLabel("Title").fill("Stretch");
  await form.getByLabel("Minutes (optional)").fill("10");
  await form.getByRole("button", { name: "Add routine" }).click();
  await expect(form).toHaveCount(0);

  // Every day by default, so it is on today and on tomorrow.
  await expect(activityCheckbox(page, "Stretch")).toBeVisible();
  await expect(activities(page).getByText("Routine")).toBeVisible();
  await expect(routines).toContainText("1 routine");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expectNoAccessibilityViolations(page, "Today with a routine");
  await page.getByRole("button", { name: "Next day" }).click();
  await expect(activityCheckbox(page, "Stretch")).toBeVisible();

  // Deleting today's copy does not bring it back on the next open.
  await page.getByRole("button", { name: "Today", exact: true }).click();
  await activities(page).getByRole("button", { name: "Delete Stretch" }).click();
  await activities(page).getByRole("button", { name: "Delete", exact: true }).click();
  await expect(activityCheckbox(page, "Stretch")).toHaveCount(0);
  await page.reload();
  await expect(routines).toContainText("1 routine");
  await expect(activityCheckbox(page, "Stretch")).toHaveCount(0);
});

test("today: Needs you today gathers metrics to log and plans ending soon", async ({
  page,
  request,
}, testInfo) => {
  await signUp(page, request, uniqueEmail(testInfo));
  const post = async (path: string, data: object) => {
    const response = await page.request.post(path, { data });
    expect(response.ok(), path).toBe(true);
  };
  await post("/v1/metrics", { name: "Water", unit: "glasses" });
  await post("/v1/plans", {
    title: "Finish the report",
    startDate: kathmanduDay(-5),
    endDate: kathmanduDay(1),
  });
  await page.goto("/today");

  const card = page.getByRole("region", { name: "Needs you today" });
  await expect(card).toContainText("Finish the report · 1 day left");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expectNoAccessibilityViolations(page, "Today with Needs you today");

  await card.getByLabel("Today's Water", { exact: true }).fill("6");
  await card.getByRole("button", { name: "Log" }).click();
  await expect(card.getByLabel("Today's Water", { exact: true })).toHaveCount(0);
  await card.getByRole("link", { name: "Finish the report" }).click();
  await expect(page).toHaveURL(/\/plans$/);
});
