import { expect, test, type Page } from "@playwright/test";
import { signUp, uniqueEmail } from "../support/accounts.js";
import { addDemoData } from "../support/demo-data.js";
import { APP_SCREENS, openScreen } from "../support/navigation.js";

// The narrowest common Android width (e.g. Realme 7 Pro in Chrome); the "phone" project is 412px.
const SMALL_PHONE = { width: 360, height: 800 };
const AUTH_PATHS = ["/login", "/register", "/forgot-password"] as const;
const APP_TABS = ["Today", "Gym", "Money", "Insights", "More"] as const;

test.use({ viewport: SMALL_PHONE, isMobile: true, hasTouch: true });

/**
 * True when the page is wider than the screen. Compared with the screen width itself: on a phone,
 * innerWidth grows with an over-wide page (the browser zooms out), so it cannot reveal one.
 */
function scrollsSideways(page: Page): Promise<boolean> {
  return page.evaluate(
    (screenWidth) => document.documentElement.scrollWidth > screenWidth,
    SMALL_PHONE.width,
  );
}

/** The viewport is fixed above, so one project is enough. */
const ONLY_ON_PHONE_PROJECT = "Runs once, at 360px.";

test("small phone: sign-in screens fit the width", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "phone", ONLY_ON_PHONE_PROJECT);
  for (const path of AUTH_PATHS) {
    await page.goto(path);
    expect(await scrollsSideways(page), `${path} scrolls sideways`).toBe(false);
  }
});

test("small phone: every screen fits, and all tabs and Settings stay in reach", async ({
  page,
  request,
}, testInfo) => {
  test.skip(testInfo.project.name !== "phone", ONLY_ON_PHONE_PROJECT);
  await signUp(page, request, uniqueEmail(testInfo));
  await addDemoData(page);
  const nav = page.getByRole("navigation", { name: "Main" });

  for (const tab of APP_TABS) {
    await nav.getByRole("link", { name: tab }).click();
    await expect(nav.getByRole("link", { name: tab })).toHaveAttribute("aria-current", "page");
    expect(await scrollsSideways(page), `${tab} scrolls sideways`).toBe(false);
    for (const other of APP_TABS) {
      await expect(nav.getByRole("link", { name: other })).toBeInViewport();
    }
    await expect(page.getByRole("link", { name: "Settings" })).toBeInViewport();
  }

  for (const screen of APP_SCREENS) {
    await openScreen(page, screen);
    await expect(page.getByText(/^Loading/)).toHaveCount(0);
    expect(await scrollsSideways(page), `${screen} scrolls sideways`).toBe(false);
  }

  await page.getByRole("link", { name: "Settings" }).click();
  await expect(page.getByRole("heading", { name: "Settings", level: 1 })).toBeVisible();
  expect(await scrollsSideways(page), "Settings scrolls sideways").toBe(false);
});
