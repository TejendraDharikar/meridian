import { describe, expect, it } from "vitest";
import { tickInPage, tickInSummary } from "@/features/activities/optimistic-tick";
import { makeActivity, summaryOf, TEST_DAY } from "@tests/support/activity-fixtures";

describe("optimistic tick", () => {
  const run = makeActivity({ minutes: 30 });
  const read = makeActivity({ minutes: 20, isDone: true });
  const page = { items: [run, read], nextCursor: null };

  it("marks only the ticked activity in the page", () => {
    const ticked = tickInPage(page, run.id, true);

    expect(ticked.items.map((activity) => activity.isDone)).toEqual([true, true]);
    expect(page.items[0]?.isDone).toBe(false);
  });

  it("moves done count and logged minutes up on tick and down on untick", () => {
    const summary = summaryOf(TEST_DAY, [run, read]);

    expect(tickInSummary(summary, run, true)).toMatchObject({ doneCount: 2, minutesLogged: 50 });
    expect(tickInSummary(summary, read, false)).toMatchObject({ doneCount: 0, minutesLogged: 0 });
  });

  it("leaves the summary alone when the state does not change", () => {
    const summary = summaryOf(TEST_DAY, [run, read]);

    expect(tickInSummary(summary, read, true)).toBe(summary);
  });
});
