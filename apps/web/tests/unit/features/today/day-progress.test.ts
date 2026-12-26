import { describe, expect, it } from "vitest";
import { combineDayProgress } from "@/features/today/day-progress";

describe("combineDayProgress", () => {
  it("reads as activities only when there are no metrics", () => {
    expect(combineDayProgress({ done: 1, total: 2 }, { done: 0, total: 0 })).toEqual({
      done: 1,
      total: 2,
      label: "1 of 2 activities done",
    });
  });

  it("adds logged metrics and says what each part counts", () => {
    expect(combineDayProgress({ done: 0, total: 1 }, { done: 2, total: 4 })).toEqual({
      done: 2,
      total: 5,
      label: "2 of 5 done: 0 of 1 activities, 2 of 4 metrics logged",
    });
  });
});
