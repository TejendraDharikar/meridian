import { expect, type Page } from "@playwright/test";

export const APP_SCREENS = [
  "Today",
  "Gym",
  "Money",
  "Insights",
  "Plans",
  "Projects",
  "Metrics",
] as const;
export type AppScreen = (typeof APP_SCREENS)[number];

/** Opens a screen from the navigation. On phones, some are one step further, behind More. */
export async function openScreen(page: Page, screen: AppScreen) {
  const nav = page.getByRole("navigation", { name: "Main" });
  await expect(nav).toBeVisible();
  const tab = nav.getByRole("link", { name: screen });
  if (await tab.isVisible()) {
    await tab.click();
  } else {
    await nav.getByRole("link", { name: "More" }).click();
    await page.getByRole("main").getByRole("link", { name: screen }).click();
  }
  await expect(page).toHaveURL(new RegExp(`/${screen.toLowerCase()}(\\?|$)`));
}
