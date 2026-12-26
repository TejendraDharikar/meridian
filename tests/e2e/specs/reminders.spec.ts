import { expect, test, type Page } from "@playwright/test";
import { logOut, signUp, uniqueEmail } from "../support/accounts.js";
import { expectNoAccessibilityViolations } from "../support/accessibility.js";
import { addDemoData } from "../support/demo-data.js";
import { openScreen } from "../support/navigation.js";

// Reminders are shown by the service worker, which playwright.config.ts blocks for other specs.
// The full browser, because Playwright's default headless one refuses every notification.
test.use({ channel: "chromium", serviceWorkers: "allow", permissions: ["notifications"] });

/** Titles of the notifications the browser is showing for the app. */
function shownNotifications(page: Page): Promise<string[]> {
  return page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    return (await registration.getNotifications()).map(({ title }) => title);
  });
}

async function openReminders(page: Page) {
  await page.getByRole("link", { name: "Settings" }).click();
  await expect(page.getByRole("heading", { name: "Reminders" })).toBeVisible();
}

/** The switch itself is hidden behind its drawing, so press the row like a person would. */
async function turnOn(page: Page, name: string) {
  await page.locator("label").filter({ hasText: name }).click();
  await expect(page.getByRole("switch", { name })).toBeChecked();
}

test("reminders: say when nothing was logged, and logging out turns them off", async ({
  page,
  request,
}, testInfo) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await signUp(page, request, uniqueEmail(testInfo));
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await openReminders(page);

  await turnOn(page, "Plans");
  await turnOn(page, "Daily reminder");
  // Midnight has always passed, whatever the time this test runs.
  await page.getByLabel("Remind me at").fill("00:00");
  await page.getByLabel("Remind me at").blur();
  await expect.poll(() => shownNotifications(page)).toContain("Nothing logged today");

  for (const theme of ["Light", "Dark"]) {
    await page.getByRole("radio", { name: theme }).check({ force: true });
    await page.screenshot({ path: testInfo.outputPath(`reminders-${theme}.png`), fullPage: true });
    await expectNoAccessibilityViolations(page, `Reminders on (${theme})`);
  }

  await page.reload();
  await expect(page.getByRole("switch", { name: "Daily reminder" })).toBeChecked();
  await logOut(page);
  expect(await page.evaluate(() => localStorage.getItem("meridian-reminders"))).toBeNull();
});

test("reminders: say when a rest is over, from another screen", async ({
  page,
  request,
}, testInfo) => {
  await signUp(page, request, uniqueEmail(testInfo));
  await addDemoData(page);
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await openReminders(page);
  await turnOn(page, "Rest timer");

  await openScreen(page, "Gym");
  await page.clock.install();
  await page.getByRole("button", { name: "Start empty workout" }).click();
  await page.getByLabel("Add an exercise").selectOption({ label: "Bench press" });
  // A blank set repeats last time's numbers, so they must have loaded.
  await expect(page.getByText(/^Last time/)).toBeVisible();
  await page.getByRole("checkbox", { name: "Bench press set 1 done" }).click();
  await expect(page.getByRole("timer")).toBeVisible();
  await openScreen(page, "Money");
  expect(await shownNotifications(page)).toEqual([]);

  await page.clock.fastForward("01:31");
  await expect.poll(() => shownNotifications(page)).toEqual(["Rest over"]);
});
