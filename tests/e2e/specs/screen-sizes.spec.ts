import { expect, test } from "@playwright/test";
import { signUp, uniqueEmail } from "../support/accounts.js";
import { addDemoData } from "../support/demo-data.js";
import { APP_SCREENS, openScreen } from "../support/navigation.js";

/** Small phone, the widths where the layout changes, and a large monitor. */
const WIDTHS = [320, 640, 768, 1024, 1280, 1920] as const;
const HEIGHT = 900;

test("screen sizes: every screen fits from a small phone to a large monitor", async ({
  page,
  request,
}, testInfo) => {
  test.skip(testInfo.project.name === "phone", "Sets its own sizes, so it runs once.");
  await signUp(page, request, uniqueEmail(testInfo));
  await addDemoData(page);

  for (const screen of APP_SCREENS) {
    await openScreen(page, screen);
    await expect(page.getByText(/^Loading/)).toHaveCount(0);
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: HEIGHT });
      const pageWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(pageWidth, `${screen} at ${String(width)}px`).toBeLessThanOrEqual(width);
    }
  }
});

test("screen sizes: on a laptop the menu is beside the page, and on a tablet above it", async ({
  page,
  request,
}, testInfo) => {
  test.skip(testInfo.project.name === "phone", "Sets its own sizes, so it runs once.");
  await signUp(page, request, uniqueEmail(testInfo));
  const menu = page.getByRole("navigation", { name: "Main" });
  const main = page.getByRole("main");

  await page.setViewportSize({ width: 1280, height: HEIGHT });
  await expect(menu).toBeVisible();
  const [sideMenu, besideMenu] = [await menu.boundingBox(), await main.boundingBox()];
  if (!sideMenu || !besideMenu) throw new Error("The menu or the page is not on screen");
  expect(sideMenu.x + sideMenu.width).toBeLessThanOrEqual(besideMenu.x);

  await page.setViewportSize({ width: 768, height: HEIGHT });
  const [topMenu, belowMenu] = [await menu.boundingBox(), await main.boundingBox()];
  if (!topMenu || !belowMenu) throw new Error("The menu or the page is not on screen");
  expect(topMenu.y + topMenu.height).toBeLessThanOrEqual(belowMenu.y);
});
