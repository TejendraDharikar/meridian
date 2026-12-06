import { expect, test, type Page } from "@playwright/test";
import { signUp, uniqueEmail } from "../support/accounts.js";
import { expectNoAccessibilityViolations } from "../support/accessibility.js";

// playwright.config.ts blocks service workers for every other spec.
test.use({ serviceWorkers: "allow" });

const MANIFEST_ICONS = [
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-512.png",
];

/** Waits until the worker has downloaded the app (it activates only after that) and runs the page. */
async function waitForServiceWorker(page: Page) {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await expect
    .poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null))
    .toBe(true);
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

test("offline: a page that cannot load shows the offline screen until the connection returns", async ({
  page,
  context,
}) => {
  await page.goto("/login");
  await waitForServiceWorker(page);

  await context.setOffline(true);
  await page.goto("/today");

  // The app's own page, served by the worker, not the browser's error page.
  await expect(page).toHaveTitle("Offline · Meridian");
  await expect(page.getByRole("heading", { name: "You're offline", level: 1 })).toBeVisible();
  // The address stays on the page that failed, so "Try again" loads it.
  await expect(page).toHaveURL(/\/today$/);
  await expectNoAccessibilityViolations(page, "offline screen");

  await context.setOffline(false);
  await page.getByRole("button", { name: "Try again" }).click();
  // Signed out, so Today sends the visitor on to log in.
  await expect(page).toHaveURL(/\/login/);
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

  expect(urls).toContain("/offline");
  expect(urls.some((url) => url.startsWith("/_next/static/"))).toBe(true);
  expect(urls.filter((url) => url.startsWith("/v1/"))).toEqual([]);
  // Pages are not kept yet: their data needs the network (ADR 0025).
  expect(urls).not.toContain("/today");
});
