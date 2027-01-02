import { expect, test } from "@playwright/test";
import { signUp, uniqueEmail } from "../support/accounts.js";

const NARROWEST_PHONE = { width: 320, height: 700 };

test("home: a visitor reads what Meridian does and goes on to sign up", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Your whole life");

  await page.getByRole("link", { name: "Start tracking" }).click();

  await expect(page).toHaveURL(/\/register$/);
});

test("privacy: the policy and the way to delete an account are open to everyone", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Privacy policy" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Privacy policy");

  await page.getByRole("link", { name: "delete your account" }).click();

  await expect(page).toHaveURL(/\/delete-account$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Delete your Meridian account");
  await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
});

test("home: someone signed in goes straight to Today, until they log out", async ({
  page,
  request,
}, testInfo) => {
  await signUp(page, request, uniqueEmail(testInfo));
  await expect(page.getByRole("heading", { name: "Today", level: 1 })).toBeVisible();

  await page.goto("/");
  await expect(page).toHaveURL(/\/today$/);

  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Your whole life");
});

test("home: all text fits on the narrowest phones", async ({ page }) => {
  await page.setViewportSize(NARROWEST_PHONE);
  await page.goto("/");

  // The page's own width cannot show this, because the scene's section hides what sticks out.
  for (const text of await page.locator("h1, h2, h3, main p:not([aria-hidden] *), main a").all()) {
    const box = await text.boundingBox();
    if (!box) continue;
    expect(box.x + box.width, await text.innerText()).toBeLessThanOrEqual(NARROWEST_PHONE.width);
  }
});

test("search engines: public pages are offered and private ones say noindex", async ({
  page,
  request,
  baseURL,
}) => {
  const origin = baseURL ?? "";
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain(`Sitemap: ${origin}/sitemap.xml`);
  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).toContain(`<loc>${origin}/register</loc>`);
  expect(sitemap).not.toContain("/today");

  for (const path of ["/today", "/settings", "/forgot-password", "/register/password"]) {
    expect(await (await request.get(path)).text(), path).toContain('content="noindex"');
  }

  await page.goto("/");
  await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /life tracker/);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", origin);
  const shareImage = await page.locator('meta[property="og:image"]').getAttribute("content");
  const image = await request.get(shareImage ?? "");
  expect(image.headers()["content-type"]).toBe("image/png");
});
