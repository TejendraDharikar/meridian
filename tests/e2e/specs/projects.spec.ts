import { expect, test, type Locator, type Page } from "@playwright/test";
import { signUp, uniqueEmail } from "../support/accounts.js";
import { openScreen } from "../support/navigation.js";

const DRAG_STEPS = 12;
/** Past dnd-kit's 6px activation distance, so the drag starts before heading for the target. */
const ACTIVATION_NUDGE_PX = 10;

function column(page: Page, name: string) {
  return page.getByRole("region", { name, exact: true });
}

function cardTitles(page: Page, name: string) {
  return column(page, name).getByRole("heading", { level: 3 });
}

/** Adds a project through the single "New project" form above the board. */
async function addProject(page: Page, columnName: string, title: string) {
  await page.getByRole("button", { name: "New project" }).click();
  const form = page.getByRole("form", { name: "Add a project" });
  await form.getByLabel("Title").fill(title);
  await form.getByLabel("Column").selectOption({ label: columnName });
  await form.getByRole("button", { name: "Add project" }).click();
  await expect(column(page, columnName).getByRole("heading", { name: title })).toBeVisible();
}

/**
 * A real pointer drag from a card's handle to the middle of `target`. It waits on the same signals a
 * person gets (the card lifts, then the announcement names the target) rather than racing dnd-kit,
 * which measures drop targets a frame after the drag starts.
 */
async function dragTo(
  page: Page,
  handle: Locator,
  target: Locator,
  expectedTarget: string,
  { followTarget = false } = {},
) {
  // A new drag cannot start while the previous drop is still animating (its handle stays pressed).
  await expect(page.locator('button[aria-pressed="true"]')).toHaveCount(0);
  const title = (await handle.getAttribute("aria-label"))?.replace(/^Drag /, "") ?? "";
  const from = await handle.boundingBox();
  const to = await target.boundingBox();
  if (!from || !to) throw new Error("Drag source or target is not visible");
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2 + ACTIVATION_NUDGE_PX, {
    steps: 2,
  });
  await expect(handle).toHaveAttribute("aria-pressed", "true");
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: DRAG_STEPS });
  // The card hops into columns it passes over, which can shift a target further down the page;
  // when asked, follow the target like a finger would.
  const settled = followTarget ? await target.boundingBox() : null;
  if (settled) {
    await page.mouse.move(settled.x + settled.width / 2, settled.y + settled.height / 2, {
      steps: 4,
    });
  }
  await expect(page.locator('[id^="DndLiveRegion"]')).toHaveText(
    `${title} is over ${expectedTarget}.`,
  );
  await page.mouse.up();
}

async function openBoard(page: Page) {
  await openScreen(page, "Projects");
  await expect(page.getByText("Your board is empty")).toBeVisible();
}

test("projects: add, drag across columns, reorder with the keyboard, edit and delete", async ({
  page,
  request,
  isMobile,
}, testInfo) => {
  test.skip(isMobile, "Cross-column dragging is covered on desktop; phones use the move buttons.");
  await signUp(page, request, uniqueEmail(testInfo));
  await openBoard(page);

  await addProject(page, "Pending", "Design logo");
  await addProject(page, "Pending", "Write README");
  await addProject(page, "Ongoing", "Build API");
  await expect(cardTitles(page, "Pending")).toHaveText(["Design logo", "Write README"]);

  // Mouse: drag "Write README" onto "Build API" in Ongoing.
  await dragTo(
    page,
    page.getByRole("button", { name: "Drag Write README" }),
    column(page, "Ongoing").getByRole("heading", { name: "Build API" }),
    "Ongoing, position 1",
  );
  await expect(cardTitles(page, "Ongoing")).toContainText(["Write README"]);
  await expect(cardTitles(page, "Pending")).toHaveText(["Design logo"]);

  // Mouse: drag into the empty Done column.
  await dragTo(
    page,
    page.getByRole("button", { name: "Drag Design logo" }),
    column(page, "Done"),
    "Done, position 1",
  );
  await expect(cardTitles(page, "Done")).toHaveText(["Design logo"]);
  await expect(page.getByText("1 of 3 done · 33%")).toBeVisible();
  await expect(page.getByRole("img", { name: /^Projects by status: .*Done 33%$/ })).toBeVisible();

  // Keyboard: pick up the top Ongoing card, move it down one, drop it.
  const ongoingBefore = await cardTitles(page, "Ongoing").allTextContents();
  const topTitle = ongoingBefore[0] ?? "";
  const keyboardHandle = page.getByRole("button", { name: `Drag ${topTitle}` });
  // dnd-kit's announcements, read out by screen readers, also tell the test when each step landed.
  const liveRegion = page.locator('[id^="DndLiveRegion"]');
  await keyboardHandle.focus();
  await page.keyboard.press("Space");
  // The sensor starts listening for arrows only after the drag has begun.
  await expect(keyboardHandle).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("ArrowDown");
  await expect(liveRegion).toHaveText(`${topTitle} is over Ongoing, position 2.`);
  await page.keyboard.press("Space");
  await expect(cardTitles(page, "Ongoing")).toHaveText([...ongoingBefore].reverse());

  await page.reload();
  await expect(cardTitles(page, "Ongoing")).toHaveText([...ongoingBefore].reverse());
  await expect(cardTitles(page, "Done")).toHaveText(["Design logo"]);
  await page.screenshot({ path: testInfo.outputPath("projects-board.png"), fullPage: true });

  await page.getByRole("button", { name: "Edit Build API" }).click();
  const form = page.getByRole("form", { name: "Edit Build API" });
  await form.getByLabel("Title").fill("Build the API");
  await form.getByLabel("Notes (optional)").fill("Express and Prisma");
  await form.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Express and Prisma")).toBeVisible();

  await page.getByRole("button", { name: "Delete Design logo" }).click();
  await column(page, "Done").getByRole("button", { name: "Delete", exact: true }).click();
  await expect(column(page, "Done").getByText("Drop projects here")).toBeVisible();
});

test("projects: move cards on with the buttons, on any screen", async ({
  page,
  request,
}, testInfo) => {
  await signUp(page, request, uniqueEmail(testInfo));
  await openBoard(page);
  await addProject(page, "Pending", "Plan the trip");

  await page.getByRole("button", { name: "Move Plan the trip to Ongoing" }).click();
  await expect(cardTitles(page, "Ongoing")).toHaveText(["Plan the trip"]);
  await page.getByRole("button", { name: "Move Plan the trip to Done" }).click();
  await expect(cardTitles(page, "Done")).toHaveText(["Plan the trip"]);
  await expect(page.getByText("1 of 1 done · 100%")).toBeVisible();

  await page.reload();
  await expect(cardTitles(page, "Done")).toHaveText(["Plan the trip"]);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.screenshot({ path: testInfo.outputPath("projects-buttons.png"), fullPage: true });
});

test("projects on a phone: stacked columns, drop on a header, collapse", async ({
  page,
  request,
  isMobile,
}, testInfo) => {
  test.skip(!isMobile, "The stacked, collapsible layout is for phones.");
  await signUp(page, request, uniqueEmail(testInfo));
  await openBoard(page);
  await addProject(page, "Pending", "Design logo");
  await addProject(page, "Pending", "Buy domain");
  await addProject(page, "Ongoing", "Build API");

  // Columns are stacked top to bottom at full width: no sideways swiping.
  const boxes = await Promise.all(
    ["Pending", "Ongoing", "Done"].map((name) => column(page, name).boundingBox()),
  );
  const [pending, ongoing, done] = boxes;
  if (!pending || !ongoing || !done) throw new Error("Columns are not visible");
  expect(pending.y).toBeLessThan(ongoing.y);
  expect(ongoing.y).toBeLessThan(done.y);
  expect(Math.round(ongoing.x)).toBe(Math.round(pending.x));
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    await page.evaluate(() => document.documentElement.clientWidth),
  );

  // Collapse the column in between, then drop on Done's header: a short drag even on a long page.
  // (Starting near the top keeps the drag away from the screen edge, where the page auto-scrolls.)
  await page.getByRole("button", { name: /^Ongoing/ }).click();
  await expect(cardTitles(page, "Ongoing")).toHaveCount(0);
  await page.getByRole("button", { name: "Drag Design logo" }).evaluate((element) => {
    element.scrollIntoView({ block: "start" });
  });
  await dragTo(
    page,
    page.getByRole("button", { name: "Drag Design logo" }),
    page.getByRole("button", { name: /^Done/ }),
    "the end of Done",
    { followTarget: true },
  );
  await expect(cardTitles(page, "Done")).toHaveText(["Design logo"]);
  await expect(cardTitles(page, "Pending")).toHaveText(["Buy domain"]);

  // Collapse choices survive a reload.
  const pendingToggle = page.getByRole("button", { name: /^Pending/ });
  await pendingToggle.click();
  await expect(pendingToggle).toHaveAttribute("aria-expanded", "false");
  await expect(cardTitles(page, "Pending")).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("button", { name: /^Pending/ })).toHaveAttribute(
    "aria-expanded",
    "false",
  );
  await expect(cardTitles(page, "Done")).toHaveText(["Design logo"]);

  await expect(page.getByRole("button", { name: /^Ongoing/ })).toHaveAttribute(
    "aria-expanded",
    "false",
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByRole("button", { name: /^Pending/ }).click();
  await page.getByRole("button", { name: /^Ongoing/ }).click();
  await expect(cardTitles(page, "Pending")).toHaveText(["Buy domain"]);
  await page.screenshot({ path: testInfo.outputPath("projects-phone.png"), fullPage: true });
});
