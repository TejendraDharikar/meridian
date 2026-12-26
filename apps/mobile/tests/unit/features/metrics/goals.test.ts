import {
  currentStreak,
  describeGoal,
  describeStreak,
  goalLine,
  hasGoal,
  meetsGoal,
  STREAK_WINDOW_DAYS,
} from "@/features/metrics/goals";
import { addDays } from "@/lib/dates";
import { makeEntry } from "@tests/support/metric-fixtures";

const TODAY = "2026-12-19";
const NO_GOAL = { goalMin: null, goalMax: null };
const WATER_GOAL = { goalMin: 4, goalMax: 5 };

/** Entries ending `daysAgo` before today, oldest first, one per day. */
function entriesEnding(values: readonly number[], daysAgo = 0) {
  return values.map((value, index) =>
    makeEntry({ date: addDays(TODAY, -(daysAgo + values.length - 1 - index)), value }),
  );
}

describe("hasGoal and meetsGoal", () => {
  it("treats either side as a goal and checks both bounds inclusively", () => {
    expect(hasGoal(NO_GOAL)).toBe(false);
    expect(hasGoal({ goalMin: 8, goalMax: null })).toBe(true);
    expect(meetsGoal(4, WATER_GOAL)).toBe(true);
    expect(meetsGoal(5, WATER_GOAL)).toBe(true);
    expect(meetsGoal(3.9, WATER_GOAL)).toBe(false);
    expect(meetsGoal(5.1, WATER_GOAL)).toBe(false);
    expect(meetsGoal(-100, NO_GOAL)).toBe(true);
  });
});

describe("describeGoal", () => {
  it("writes a range with the unit once, and each one-sided goal in words", () => {
    expect(describeGoal(WATER_GOAL, "L")).toBe("Goal 4–5 L");
    expect(describeGoal({ goalMin: 8, goalMax: null }, "hours")).toBe("Goal at least 8 hours");
    expect(describeGoal({ goalMin: null, goalMax: 2 }, null)).toBe("Goal at most 2");
    expect(describeGoal({ goalMin: 8, goalMax: 8 }, "hours")).toBe("Goal 8 hours");
    expect(describeGoal(NO_GOAL, "hours")).toBeNull();
  });

  it("uses the rating scale's suffix for a scale unit", () => {
    expect(describeGoal({ goalMin: 4, goalMax: null }, "1-5")).toBe("Goal at least 4 / 5");
  });
});

describe("currentStreak", () => {
  it("counts days in a row that meet the goal, ending today", () => {
    const entries = entriesEnding([3, 4, 4.5, 5]);
    expect(currentStreak(entries, TODAY, WATER_GOAL)).toEqual({ days: 3, isAtLeast: false });
  });

  it("counts back from yesterday when today is not logged yet", () => {
    const entries = entriesEnding([4, 4, 4], 1);
    expect(currentStreak(entries, TODAY, WATER_GOAL).days).toBe(3);
  });

  it("is broken by a missed day and by a value outside the goal", () => {
    expect(currentStreak(entriesEnding([4, 4], 2), TODAY, WATER_GOAL).days).toBe(0);
    expect(currentStreak(entriesEnding([4, 6]), TODAY, WATER_GOAL).days).toBe(0);
  });

  it("counts any logged day for a metric without a goal", () => {
    expect(currentStreak(entriesEnding([1, -3, 900]), TODAY, NO_GOAL).days).toBe(3);
  });

  it("stops at the loaded window and says the streak may be longer", () => {
    const entries = entriesEnding(Array.from({ length: STREAK_WINDOW_DAYS + 5 }, () => 4));
    expect(currentStreak(entries, TODAY, WATER_GOAL)).toEqual({
      days: STREAK_WINDOW_DAYS,
      isAtLeast: true,
    });
  });
});

describe("describeStreak", () => {
  it("hides an empty streak and marks a window-long one with a plus", () => {
    expect(describeStreak({ days: 0, isAtLeast: false })).toBeNull();
    expect(describeStreak({ days: 1, isAtLeast: false })).toBe("1-day streak");
    expect(describeStreak({ days: 90, isAtLeast: true })).toBe("90+ day streak");
  });
});

describe("goalLine", () => {
  it("is drawn at the side to reach, or at the limit when there is only that", () => {
    expect(goalLine(WATER_GOAL, "L")).toEqual({ value: 4, label: "Goal 4–5 L" });
    expect(goalLine({ goalMin: null, goalMax: 2 }, null)?.value).toBe(2);
    expect(goalLine(NO_GOAL, "L")).toBeUndefined();
  });
});
