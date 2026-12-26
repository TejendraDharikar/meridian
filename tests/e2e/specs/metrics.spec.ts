import { expect, test, type Page } from "@playwright/test";
import { signUp, uniqueEmail } from "../support/accounts.js";
import { kathmanduDay } from "../support/demo-data.js";
import { openScreen } from "../support/navigation.js";

function card(page: Page, name: string) {
  return page.getByRole("article", { name });
}

function chart(page: Page) {
  return page.getByRole("region", { name: "Metrics overview" }).getByRole("img");
}

async function addMetric(page: Page, name: string, unit: string) {
  await page.getByRole("button", { name: "New metric" }).click();
  const form = page.getByRole("form", { name: "Add a metric" });
  await form.getByLabel("Name").fill(name);
  await form.getByLabel("Unit (optional)").fill(unit);
  await form.getByRole("button", { name: "Add metric" }).click();
  await expect(card(page, name)).toBeVisible();
}

/** The past-day form opens from "Add a past day" and stays open between saves. */
async function logDay(page: Page, name: string, day: string, value: string) {
  const form = page.getByRole("form", { name: `Log ${name} for a day` });
  if (!(await form.isVisible())) await page.getByRole("button", { name: "Add a past day" }).click();
  await form.getByLabel("Day").fill(day);
  await form.getByLabel(/^Value/).fill(value);
  await form.getByRole("button", { name: "Save day" }).click();
}

test("metrics: define metrics, log values, read the trend, edit and delete", async ({
  page,
  request,
}, testInfo) => {
  await signUp(page, request, uniqueEmail(testInfo));
  await openScreen(page, "Metrics");
  await expect(page.getByText(/No metrics yet/)).toBeVisible();

  await addMetric(page, "Sleep", "hours");
  await addMetric(page, "Water", "glasses");
  // A new metric is selected, so its history is the one shown.
  await expect(page.getByRole("heading", { name: "Water history" })).toBeVisible();
  await expect(page.getByText("0 of 2 logged today")).toBeVisible();

  await card(page, "Sleep").getByRole("spinbutton", { name: "Today's Sleep" }).fill("7.5");
  await card(page, "Sleep").getByRole("button", { name: "Log" }).click();
  await expect(card(page, "Sleep").getByText("7.5 hours")).toBeVisible();
  await expect(page.getByText("1 of 2 logged today")).toBeVisible();

  await card(page, "Sleep").getByRole("button", { name: "Show Sleep trend" }).click();
  await logDay(page, "Sleep", kathmanduDay(-1), "6");
  await logDay(page, "Sleep", kathmanduDay(-2), "8");
  await logDay(page, "Sleep", kathmanduDay(-40), "9");
  await expect(chart(page)).toHaveAccessibleName(
    /^Sleep: 3 days logged, from 6 hours to 8 hours, latest 7.5 hours/,
  );
  await expect(card(page, "Sleep").getByText(/· \+1\.5 since /)).toBeVisible();

  await page.getByRole("button", { name: "90 days" }).click();
  await expect(chart(page)).toHaveAccessibleName(/^Sleep: 4 days logged, from 6 hours to 9 hours/);
  // Reduced motion shows the finished chart at once, which also checks nothing depends on motion.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.screenshot({ path: testInfo.outputPath("metrics.png"), fullPage: true });
  await page.emulateMedia({ reducedMotion: "no-preference" });

  // A day that has not happened yet is refused before it reaches the API.
  await logDay(page, "Sleep", kathmanduDay(1), "7");
  await expect(page.getByText("Choose today or an earlier day")).toBeVisible();

  const values = page.getByRole("list", { name: "Sleep values" });
  await values
    .getByRole("button", { name: /^Edit Sleep for/ })
    .first()
    .click();
  await values.getByRole("spinbutton").fill("7");
  await values.getByRole("button", { name: "Save" }).click();
  await expect(card(page, "Sleep").getByText("7 hours")).toBeVisible();

  await values
    .getByRole("button", { name: /^Delete Sleep for/ })
    .first()
    .click();
  await values.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(card(page, "Sleep").getByText("6 hours")).toBeVisible();
  await expect(page.getByText("0 of 2 logged today")).toBeVisible();

  await page.reload();
  await expect(card(page, "Sleep").getByText("6 hours")).toBeVisible();

  await page.getByRole("button", { name: "Delete metric" }).click();
  await page
    .getByRole("group", { name: "Delete Sleep?" })
    .getByRole("button", { name: "Delete" })
    .click();
  await expect(card(page, "Sleep")).toBeHidden();
  await expect(page.getByRole("heading", { name: "Water history" })).toBeVisible();
});

test("metrics: a daily goal shows with a streak, and Today's ring counts logged metrics", async ({
  page,
  request,
}, testInfo) => {
  await signUp(page, request, uniqueEmail(testInfo));
  await openScreen(page, "Metrics");

  await page.getByRole("button", { name: "New metric" }).click();
  const form = page.getByRole("form", { name: "Add a metric" });
  await form.getByLabel("Name").fill("Water");
  await form.getByLabel("Unit (optional)").fill("L");
  await form.getByLabel("Daily goal: at least (optional)").fill("5");
  await form.getByLabel("Daily goal: at most (optional)").fill("4");
  await form.getByRole("button", { name: "Add metric" }).click();
  await expect(form.getByText("Enter a value at or above the lower goal")).toBeVisible();
  await form.getByLabel("Daily goal: at least (optional)").fill("4");
  await form.getByLabel("Daily goal: at most (optional)").fill("5");
  await form.getByRole("button", { name: "Add metric" }).click();
  await expect(card(page, "Water").getByText("Goal 4–5 L")).toBeVisible();

  await logDay(page, "Water", kathmanduDay(-1), "4.5");
  await card(page, "Water").getByRole("spinbutton", { name: "Today's Water" }).fill("4");
  await card(page, "Water").getByRole("button", { name: "Log" }).click();
  await expect(card(page, "Water").getByText("Goal 4–5 L · 2-day streak")).toBeVisible();

  await page.getByRole("link", { name: "Today" }).click();
  await expect(
    page.getByRole("img", { name: "1 of 1 done: 0 of 0 activities, 1 of 1 metrics logged" }),
  ).toBeVisible();
});

test("metrics: add from the library in one tap and reach the goal", async ({
  page,
  request,
}, testInfo) => {
  await signUp(page, request, uniqueEmail(testInfo));
  await openScreen(page, "Metrics");
  // Someone who tracks nothing yet sees the library at once.
  await page.getByRole("button", { name: "Add Water" }).click();
  await expect(card(page, "Water").getByText(/Goal at least 8 glasses/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Add Water" })).toBeHidden();

  await card(page, "Water").getByRole("spinbutton", { name: "Today's Water" }).fill("8");
  await card(page, "Water").getByRole("button", { name: "Log" }).click();
  await expect(card(page, "Water").getByText("Goal reached today")).toBeVisible();
});
