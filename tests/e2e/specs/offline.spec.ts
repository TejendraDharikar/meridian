import { expect, test, type Page } from "@playwright/test";
import { logOut, signUp, uniqueEmail } from "../support/accounts.js";
import { expectNoAccessibilityViolations } from "../support/accessibility.js";

// playwright.config.ts blocks service workers for every other spec.
test.use({ serviceWorkers: "allow" });

const MANIFEST_ICONS = [
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-512.png",
];
const KEPT_APP_PAGES = [
  "/today",
  "/gym",
  "/money",
  "/insights",
  "/more",
  "/plans",
  "/projects",
  "/metrics",
  "/settings",
];
// apps/web/src/lib/saved-data.ts
const SAVED_DATA_KEY = "meridian-saved-data";

/** Waits until the worker has downloaded the app (it activates only after that) and runs the page. */
async function waitForServiceWorker(page: Page) {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await expect
    .poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null))
    .toBe(true);
}

/** The app's saved copy of its data on this device, or null when there is none. */
function savedDataOnDevice(page: Page): Promise<string | null> {
  return page.evaluate((key) => localStorage.getItem(key), SAVED_DATA_KEY);
}

function activityCheckbox(page: Page, title: string) {
  return page.getByRole("checkbox", { name: title, exact: true });
}

/** Every URL in the page's cache storage, across all caches. */
function cachedUrls(page: Page): Promise<string[]> {
  return page.evaluate(async () => {
    const urls: string[] = [];
    for (const name of await caches.keys()) {
      const requests = await (await caches.open(name)).keys();
      urls.push(...requests.map((request) => new URL(request.url).pathname));
    }
    return urls;
  });
}

test("offline: the app installs with its name, start page and icons", async ({ page, request }) => {
  await page.goto("/login");

  const manifestHref = await page.locator('link[rel="manifest"]').getAttribute("href");
  const manifestResponse = await request.get(manifestHref ?? "");
  expect(manifestResponse.ok()).toBe(true);
  const manifest: unknown = await manifestResponse.json();
  expect(manifest).toMatchObject({ name: "Meridian", start_url: "/today", display: "standalone" });

  const appleIconHref = await page.locator('link[rel="apple-touch-icon"]').getAttribute("href");
  for (const iconPath of [...MANIFEST_ICONS, appleIconHref ?? ""]) {
    const icon = await request.get(iconPath);
    expect(icon.ok(), iconPath).toBe(true);
    expect(icon.headers()["content-type"], iconPath).toBe("image/png");
  }
});

test("offline: a page that is not kept shows the offline screen until the connection returns", async ({
  page,
  context,
}) => {
  await page.goto("/register");
  await waitForServiceWorker(page);

  await context.setOffline(true);
  await page.goto("/login");

  // The app's own page, served by the worker, not the browser's error page.
  await expect(page).toHaveTitle("Offline · Meridian");
  await expect(page.getByRole("heading", { name: "You're offline", level: 1 })).toBeVisible();
  // The address stays on the page that failed, so "Try again" loads it.
  await expect(page).toHaveURL(/\/login$/);
  await expectNoAccessibilityViolations(page, "offline screen");

  await context.setOffline(false);
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("heading", { name: "Welcome back", level: 1 })).toBeVisible();
});

test("offline: saved data opens without a connection, and logging out removes it", async ({
  page,
  context,
  request,
}, testInfo) => {
  // Screens fade in; the accessibility check must see their final colours.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await signUp(page, request, uniqueEmail(testInfo));
  await waitForServiceWorker(page);
  const quickAdd = page.getByLabel("New activity title");
  await quickAdd.fill("Read 20 pages");
  await quickAdd.press("Enter");
  await expect(activityCheckbox(page, "Read 20 pages")).toBeVisible();
  // Sent and refreshed, so the device's copy holds it as saved, not as a save still on its way.
  await expect(page.getByText("Waiting to send", { exact: true })).toHaveCount(0);
  // The app saves its data at most once a second.
  await expect.poll(() => savedDataOnDevice(page)).toContain("Read 20 pages");

  await context.setOffline(true);
  await page.reload();

  await expect(
    page.getByText("You're offline. You're seeing what's saved on this device"),
  ).toBeVisible();
  await expect(activityCheckbox(page, "Read 20 pages")).toBeVisible();
  await expectNoAccessibilityViolations(page, "Today offline");

  // A new activity waits on the device and shows at once (ADR 0025, step 4).
  await quickAdd.fill("Stretch");
  await quickAdd.press("Enter");
  await expect(quickAdd).toHaveValue("");
  await expect(activityCheckbox(page, "Stretch")).toBeVisible();
  await expect(page.getByText("Waiting to send", { exact: true })).toBeVisible();

  // The day before was never loaded, so it says so instead of loading forever.
  await page.getByRole("button", { name: "Previous day" }).click();
  await expect(page).toHaveURL(/\/today\?date=/);
  await expect(page.getByText("Not saved on this device yet").first()).toBeVisible();

  // Any address of a kept page opens from the device, whatever its query.
  await page.goto("/money?view=trends");
  await expect(page).toHaveTitle("Money · Meridian");
  await expect(page.getByText("Not saved on this device yet").first()).toBeVisible();

  // Back online, the waiting activity is sent.
  await context.setOffline(false);
  await page.goto("/today");
  await expect(activityCheckbox(page, "Stretch")).toBeVisible();
  await expect(page.getByText("Waiting to send", { exact: true })).toHaveCount(0);
  await logOut(page);
  // Clearing the cache saves it once more, a second later at most, with none of the data in it.
  await expect.poll(() => savedDataOnDevice(page)).toContain('"queries":[]');
});

test("offline: Today's changes wait on the device, survive a reload and are sent in order", async ({
  page,
  context,
  request,
}, testInfo) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await signUp(page, request, uniqueEmail(testInfo));
  await waitForServiceWorker(page);
  const quickAdd = page.getByLabel("New activity title");
  await quickAdd.fill("Run");
  await quickAdd.press("Enter");
  await expect(activityCheckbox(page, "Run")).toBeVisible();
  // Sent and refreshed, so the device's copy holds it as saved, not as a save still on its way.
  await expect(page.getByText("Waiting to send", { exact: true })).toHaveCount(0);
  await expect.poll(() => savedDataOnDevice(page)).toContain("Run");

  await context.setOffline(true);
  await quickAdd.fill("Stretch");
  await quickAdd.press("Enter");
  await activityCheckbox(page, "Run").check();

  await expect(page.getByRole("img", { name: "1 of 2 activities done" })).toBeVisible();
  await expect(page.getByText("2 changes waiting to send")).toBeVisible();
  await expectNoAccessibilityViolations(page, "Today with changes waiting");

  // Closing the app offline keeps them: they are saved with the rest of the device's data.
  await expect.poll(() => savedDataOnDevice(page)).toContain("Stretch");
  await page.reload();
  await expect(activityCheckbox(page, "Stretch")).toBeVisible();
  await expect(activityCheckbox(page, "Run")).toBeChecked();
  await expect(page.getByText("2 changes waiting to send")).toBeVisible();

  await context.setOffline(false);
  await expect(page.getByText(/changes? waiting to send|Sending/)).toHaveCount(0);

  // The server has both: a fresh load shows them without anything waiting.
  await page.reload();
  await expect(activityCheckbox(page, "Stretch")).toBeVisible();
  await expect(activityCheckbox(page, "Run")).toBeChecked();
  await expect(page.getByText("Waiting to send", { exact: true })).toHaveCount(0);
});

test("offline: a transaction added offline is listed at once and sent when back online", async ({
  page,
  context,
  request,
}, testInfo) => {
  await signUp(page, request, uniqueEmail(testInfo));
  await waitForServiceWorker(page);
  await page.getByRole("link", { name: "Money" }).click();
  await expect(page.getByText("No transactions this month")).toBeVisible();
  await expect.poll(() => savedDataOnDevice(page)).toContain("/v1/transactions");

  await context.setOffline(true);
  await page.getByRole("button", { name: "New transaction" }).click();
  const form = page.getByRole("form", { name: "Add a transaction" });
  await form.getByLabel(/^Amount/).fill("450");
  await form.getByLabel("Note (optional)").fill("Momo");
  await form.getByRole("button", { name: "Add transaction" }).click();

  const list = page.getByRole("region", { name: "Transactions" });
  await expect(form).toHaveCount(0);
  await expect(list.getByText("Momo")).toBeVisible();
  await expect(list.getByText("Waiting to send")).toBeVisible();

  await context.setOffline(false);
  await expect(list.getByText("Waiting to send")).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("region", { name: "Transactions" }).getByText("Momo")).toBeVisible();
});

test("offline: the service worker keeps the app's files but never personal data", async ({
  page,
  request,
}, testInfo) => {
  await signUp(page, request, uniqueEmail(testInfo));
  await waitForServiceWorker(page);
  // Load Today's data again now that the worker runs the page, so its API calls pass through it.
  await page.reload();
  await expect(page.getByText("Nothing planned for this day yet")).toBeVisible();

  const urls = await cachedUrls(page);

  expect(urls).toEqual(expect.arrayContaining(["/offline", ...KEPT_APP_PAGES]));
  expect(urls.some((url) => url.startsWith("/_next/static/"))).toBe(true);
  expect(urls.filter((url) => url.startsWith("/v1/"))).toEqual([]);
});
