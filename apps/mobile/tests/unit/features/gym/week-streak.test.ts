import { weekStreak } from "@/features/gym/week-streak";

function weeks(...workouts: number[]) {
  return workouts.map((count) => ({
    weekStart: "2026-12-21",
    workouts: count,
    minutes: 0,
    sets: 0,
    volumeGrams: 0,
  }));
}

describe("weekStreak", () => {
  it("counts back from this week to the first week without a workout", () => {
    expect(weekStreak(weeks(1, 0, 2, 1))).toBe(2);
    expect(weekStreak(weeks(1, 1))).toBe(2);
  });

  it("does not break the streak before this week's first workout", () => {
    expect(weekStreak(weeks(0, 1, 1, 0))).toBe(2);
    expect(weekStreak(weeks(1, 0, 0))).toBe(0);
    expect(weekStreak([])).toBe(0);
  });
});
