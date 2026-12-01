import { expect, test, type Page } from "@playwright/test";
import { signUp, uniqueEmail } from "../support/accounts.js";
import { kathmanduDay } from "../support/demo-data.js";

function timeline(page: Page) {
  return page.getByRole("region", { name: "Timeline" });
}

function filter(page: Page, name: string) {
  return page.getByRole("group", { name: "Filter plans" }).getByRole("button", { name });
}

async function addPlan(page: Page, title: string, startDate: string, endDate: string) {
  await page.getByRole("button", { name: "New plan" }).click();
  const form = page.getByRole("form", { name: "Add a plan" });
  await form.getByLabel("Title").fill(title);
  await form.getByLabel("Start date").fill(startDate);
  await form.getByLabel("End date").fill(endDate);
  await form.getByRole("button", { name: "Add plan" }).click();
  await expect(timeline(page).getByRole("heading", { name: title, level: 3 })).toBeVisible();
}

test("plans: add plans, see them on the timeline, filter, complete, edit and delete", async ({
  page,
  request,
}, testInfo) => {
  await signUp(page, request, uniqueEmail(testInfo));
  await page.getByRole("link", { name: "Plans" }).click();
  await expect(page).toHaveURL(/\/plans$/);
  await expect(page.getByText(/No plans yet/)).toBeVisible();

  await addPlan(page, "Read 4 books", kathmanduDay(-10), kathmanduDay(30));
  await addPlan(page, "Annapurna trek", kathmanduDay(20), kathmanduDay(32));
  await addPlan(page, "Renew passport", kathmanduDay(-30), kathmanduDay(-3));

  await expect(timeline(page).getByText("Today", { exact: true })).toBeVisible();
  await expect(timeline(page).getByText(/· 30 days left$/)).toBeVisible();
  await expect(timeline(page).getByText(/· Starts in 20 days$/)).toBeVisible();
  await expect(timeline(page).getByText(/· 3 days overdue$/)).toBeVisible();
  await expect(page.getByText("0 of 3 done · 0%")).toBeVisible();
  for (const label of ["In progress", "Upcoming", "Overdue"]) {
    // The count-up settles on the real number.
    await expect(filter(page, `${label} 1`)).toContainText("1");
  }
  // Reduced motion shows the finished timeline at once, which also checks nothing depends on motion.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.screenshot({ path: testInfo.outputPath("plans-timeline.png"), fullPage: true });
  await page.emulateMedia({ reducedMotion: "no-preference" });

  await filter(page, "Overdue 1").click();
  await expect(timeline(page).getByRole("heading", { level: 3 })).toHaveText(["Renew passport"]);
  await page.getByRole("button", { name: "Show all" }).click();

  await page.getByRole("button", { name: "Mark Renew passport done" }).click();
  await expect(page.getByRole("button", { name: "Reopen Renew passport" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.getByText("1 of 3 done · 33%")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "Reopen Renew passport" })).toBeVisible();
  await page.getByRole("button", { name: "Reopen Renew passport" }).click();
  await expect(page.getByText("0 of 3 done · 0%")).toBeVisible();

  await page.getByRole("button", { name: "Edit Annapurna trek" }).click();
  const editForm = page.getByRole("form", { name: "Edit Annapurna trek" });
  await editForm.getByLabel("Title").fill("Annapurna base camp trek");
  await editForm.getByRole("button", { name: "Save changes" }).click();
  await expect(
    timeline(page).getByRole("heading", { name: "Annapurna base camp trek", level: 3 }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Delete Read 4 books" }).click();
  await timeline(page).getByRole("button", { name: "Delete", exact: true }).click();
  await expect(timeline(page).getByRole("heading", { name: "Read 4 books" })).toHaveCount(0);
  await expect(page.getByText("0 of 2 done · 0%")).toBeVisible();
});

test("plans: an end date before the start date is caught before anything is sent", async ({
  page,
  request,
}, testInfo) => {
  await signUp(page, request, uniqueEmail(testInfo));
  await page.goto("/plans");

  await page.getByRole("button", { name: "New plan" }).click();
  const form = page.getByRole("form", { name: "Add a plan" });
  await form.getByLabel("Title").fill("Backwards");
  await form.getByLabel("Start date").fill(kathmanduDay(5));
  await form.getByLabel("End date").fill(kathmanduDay(1));
  await form.getByRole("button", { name: "Add plan" }).click();

  await expect(form.getByText("Choose an end date on or after the start date")).toBeVisible();
  await expect(page.getByText(/No plans yet/)).toBeVisible();
});
