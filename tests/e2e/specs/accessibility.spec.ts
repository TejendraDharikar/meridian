import { expect, test, type Page } from "@playwright/test";
import { signUp, uniqueEmail } from "../support/accounts.js";
import { expectNoAccessibilityViolations } from "../support/accessibility.js";
import { addDemoData } from "../support/demo-data.js";
import { APP_SCREENS, openScreen } from "../support/navigation.js";

const THEMES = ["light", "dark"] as const;

async function chooseTheme(page: Page, theme: (typeof THEMES)[number]) {
  // On Settings the gear closes it instead, so only open Settings from elsewhere.
  if (new URL(page.url()).pathname !== "/settings") {
    await page.getByRole("link", { name: "Settings" }).click();
  }
  await page
    .getByRole("radio", { name: theme === "dark" ? "Dark" : "Light" })
    .check({ force: true });
  await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
}

test.beforeEach(async ({ page }) => {
  // Half-faded elements would read as low contrast, so scan the settled page.
  await page.emulateMedia({ reducedMotion: "reduce" });
});

test("accessibility: the home and sign-in pages pass WCAG 2.2 AA in both themes", async ({
  page,
}) => {
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    for (const path of ["/", "/login", "/register", "/forgot-password"]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expectNoAccessibilityViolations(page, `${path} (${colorScheme})`);
    }
  }
});

test("accessibility: every screen passes WCAG 2.2 AA in both themes", async ({
  page,
  request,
}, testInfo) => {
  await signUp(page, request, uniqueEmail(testInfo));
  await addDemoData(page);

  for (const theme of THEMES) {
    await chooseTheme(page, theme);
    await expectNoAccessibilityViolations(page, `Settings (${theme})`);
    for (const screen of APP_SCREENS) {
      await openScreen(page, screen);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.getByText(/^Loading/)).toHaveCount(0);
      await expectNoAccessibilityViolations(page, `${screen} (${theme})`);
    }
  }
});

test("accessibility: the first Tab offers a skip link that moves focus to the content", async ({
  page,
  request,
}, testInfo) => {
  test.skip(testInfo.project.name === "phone", "Skip links are for keyboard users.");
  await signUp(page, request, uniqueEmail(testInfo));
  await page.goto("/plans");
  await expect(page.getByRole("heading", { name: "Plans", level: 1 })).toBeVisible();

  await page.keyboard.press("Tab");
  const skipLink = page.getByRole("link", { name: "Skip to content" });
  await expect(skipLink).toBeFocused();
  await expect(skipLink).toBeVisible();

  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();
  await page.keyboard.press("Tab");
  // The next stop is inside the screen, past the header and the tabs: the first overview tile.
  await expect(
    page.getByRole("group", { name: "Filter plans" }).getByRole("button").first(),
  ).toBeFocused();
});
