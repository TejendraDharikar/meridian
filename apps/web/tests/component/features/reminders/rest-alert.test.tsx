import { act } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startDraft, workoutDraftName } from "@/features/gym/workout-draft";
import { ReminderRunner } from "@/features/reminders/components/reminder-runner";
import { changeReminderSettings } from "@/features/reminders/reminder-settings";
import { writeDeviceDraft } from "@/lib/device-drafts";
import { useFakeNotifications } from "@tests/support/fake-notifications";
import { TEST_USER } from "@tests/support/fixtures";
import { renderWithProviders } from "@tests/support/render-with-providers";

const NOW = new Date("2026-12-26T10:00:00Z").getTime();
const REST_MS = 90_000;

/** What the gym screen saves when a set is ticked (or, with null, when the rest is skipped). */
function rest(restEndsAt: number | null) {
  act(() => {
    writeDeviceDraft(workoutDraftName(TEST_USER.id), {
      ...startDraft("2026-12-26", NOW),
      restEndsAt,
    });
  });
}

function wait(ms: number) {
  return act(() => vi.advanceTimersByTimeAsync(ms));
}

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
  changeReminderSettings({ rest: true });
});
afterEach(() => {
  vi.useRealTimers();
});

describe("ReminderRunner: rest timer", () => {
  it("tells once when each rest is over", async () => {
    const { shown, titles } = useFakeNotifications();
    renderWithProviders(<ReminderRunner userId={TEST_USER.id} />);

    rest(NOW + REST_MS);
    await wait(REST_MS - 1);
    expect(titles()).toEqual([]);
    await wait(1);
    expect(titles()).toEqual(["Rest over"]);

    rest(NOW + 2 * REST_MS);
    await wait(REST_MS);
    expect(titles()).toEqual(["Rest over", "Rest over"]);
    // Different tags, or the browser would swap the second one in without a sound.
    expect(new Set(shown.map(({ options }) => options?.tag)).size).toBe(2);
  });

  it("stays quiet when the rest is skipped", async () => {
    const { titles } = useFakeNotifications();
    renderWithProviders(<ReminderRunner userId={TEST_USER.id} />);

    rest(NOW + REST_MS);
    rest(null);
    await wait(REST_MS);

    expect(titles()).toEqual([]);
  });

  it("stays quiet when it is turned off, or the rest ended before the app was opened", async () => {
    const { titles } = useFakeNotifications();
    rest(NOW - 1);
    renderWithProviders(<ReminderRunner userId={TEST_USER.id} />);
    await wait(REST_MS);

    rest(Date.now() + REST_MS);
    act(() => {
      changeReminderSettings({ rest: false });
    });
    await wait(REST_MS);

    expect(titles()).toEqual([]);
  });
});
