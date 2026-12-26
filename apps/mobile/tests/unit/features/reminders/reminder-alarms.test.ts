import {
  DAILY_REMINDER_DAYS,
  dailyAlarms,
  planAlarms,
  restAlarms,
} from "@/features/reminders/reminder-alarms";
import { phoneTimeOn } from "@/lib/dates";
import { makePlan } from "@tests/support/plan-fixtures";

const TODAY = "2026-11-28";
const NOON = phoneTimeOn(TODAY, "12:00");

describe("dailyAlarms", () => {
  const input = { today: TODAY, time: "20:00", hasLoggedToday: false, now: NOON };

  it("sets one a day from today, at the chosen time", () => {
    const alarms = dailyAlarms(input);

    expect(alarms).toHaveLength(DAILY_REMINDER_DAYS);
    expect(alarms[0]).toMatchObject({ id: TODAY, at: phoneTimeOn(TODAY, "20:00") });
    expect(alarms.at(-1)?.at).toEqual(phoneTimeOn("2026-12-11", "20:00"));
  });

  it("leaves today out once something is logged, or when its time has passed", () => {
    expect(dailyAlarms({ ...input, hasLoggedToday: true })[0]?.id).toBe("2026-11-29");
    expect(dailyAlarms({ ...input, time: "08:00" })[0]?.id).toBe("2026-11-29");
  });
});

describe("planAlarms", () => {
  it("reminds the morning a plan starts and the morning before it ends", () => {
    const plan = makePlan({ title: "Trek", startDate: "2026-12-01", endDate: "2026-12-10" });

    expect(planAlarms([plan], NOON)).toEqual([
      expect.objectContaining({ title: "Trek", at: phoneTimeOn("2026-12-01", "09:00") }),
      expect.objectContaining({ title: "Trek", at: phoneTimeOn("2026-12-09", "09:00") }),
    ]);
  });

  it("reminds once for a plan too short for both", () => {
    const plan = makePlan({ startDate: "2026-12-01", endDate: "2026-12-02" });

    expect(planAlarms([plan], NOON)).toHaveLength(1);
  });

  it("skips mornings that have passed and completed plans", () => {
    const running = makePlan({ startDate: "2026-11-20", endDate: "2026-12-10" });
    const over = makePlan({ startDate: "2026-11-01", endDate: "2026-11-10" });
    const done = makePlan({
      startDate: "2026-12-01",
      endDate: "2026-12-10",
      completedAt: "2026-11-27T10:00:00.000Z",
    });

    expect(planAlarms([running, over, done], NOON).map(({ id }) => id)).toEqual([
      `${running.id}:end`,
    ]);
  });
});

describe("restAlarms", () => {
  it("rings urgently at the end of a rest, and not for one that is over or skipped", () => {
    const now = NOON.getTime();

    expect(restAlarms(now + 60_000, NOON)).toEqual([
      expect.objectContaining({ at: new Date(now + 60_000), isUrgent: true }),
    ]);
    expect(restAlarms(now - 1, NOON)).toEqual([]);
    expect(restAlarms(null, NOON)).toEqual([]);
  });
});
