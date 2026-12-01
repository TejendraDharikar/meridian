import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TodayScreen } from "@/features/activities/components/today-screen";
import type { Routine } from "@/features/activities/types";
import { useFakeActivityApi } from "@tests/support/fake-activity-api";
import { renderWithProviders } from "@tests/support/render-with-providers";

// Today is Saturday 5 December 2026 in Kathmandu.
const SATURDAY = 6;
const EVERY_DAY = [1, 2, 3, 4, 5, 6, 7];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-05T06:00:00Z"));
});

afterEach(() => {
  vi.useRealTimers();
});

function makeRoutine(overrides: Partial<Routine> = {}): Routine {
  return {
    id: "0194f0c2-0000-7000-8000-000000000899",
    title: "Morning run",
    categoryId: null,
    minutes: 30,
    weekdays: EVERY_DAY,
    isPaused: false,
    createdAt: "2026-11-28T00:00:00.000Z",
    updatedAt: "2026-11-28T00:00:00.000Z",
    ...overrides,
  };
}

async function renderToday(requestedDate?: string) {
  renderWithProviders(<TodayScreen requestedDate={requestedDate} />);
  return screen.findByRole("region", { name: "Routines" });
}

async function showRoutines(section: HTMLElement) {
  await userEvent.setup().click(await within(section).findByRole("button", { name: "Show" }));
}

describe("Routines", () => {
  it("adds today's routines to the day when Today opens, tagged as routines", async () => {
    useFakeActivityApi({
      routines: [
        makeRoutine(),
        makeRoutine({ id: "weekdays", title: "Stand-up", weekdays: [1, 2, 3, 4, 5] }),
      ],
    });

    await renderToday();

    const activities = screen.getByRole("region", { name: "Activities" });
    expect(await within(activities).findByLabelText("Morning run")).toBeInTheDocument();
    expect(within(activities).getByText("Routine")).toBeInTheDocument();
    // Saturday is not a weekday.
    expect(within(activities).queryByLabelText("Stand-up")).not.toBeInTheDocument();
  });

  it("does not add routines to a past day", async () => {
    useFakeActivityApi({ routines: [makeRoutine()] });

    await renderToday("2026-12-01");

    expect(await screen.findByText(/Nothing planned for this day yet/)).toBeInTheDocument();
  });

  it("adds a routine on chosen days, and it appears today when today is one of them", async () => {
    const api = useFakeActivityApi({});
    const section = await renderToday();
    const user = userEvent.setup();
    expect(await within(section).findByText(/No routines yet/)).toBeInTheDocument();

    await user.click(within(section).getByRole("button", { name: "Add a routine" }));
    const form = within(section).getByRole("form", { name: "Add a routine" });
    await user.type(within(form).getByLabelText("Title"), "Read");
    for (const day of ["Mon", "Tue", "Wed", "Thu", "Fri", "Sun"]) {
      await user.click(within(form).getByRole("checkbox", { name: day }));
    }
    await user.click(within(form).getByRole("button", { name: "Add routine" }));

    const activities = screen.getByRole("region", { name: "Activities" });
    expect(await within(activities).findByLabelText("Read")).toBeInTheDocument();
    expect(api.requests).toContainEqual({
      method: "POST",
      path: "/v1/routines",
      body: { title: "Read", minutes: 0, weekdays: [SATURDAY] },
    });
    await showRoutines(section);
    expect(within(section).getByText("Sat")).toBeInTheDocument();
  });

  it("asks for at least one day and a title", async () => {
    const api = useFakeActivityApi({});
    const section = await renderToday();
    const user = userEvent.setup();

    await user.click(await within(section).findByRole("button", { name: "Add a routine" }));
    const form = within(section).getByRole("form", { name: "Add a routine" });
    for (const day of ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]) {
      await user.click(within(form).getByRole("checkbox", { name: day }));
    }
    await user.click(within(form).getByRole("button", { name: "Add routine" }));

    expect(await within(form).findByText("Choose at least one day")).toBeInTheDocument();
    expect(within(form).getByText("Enter a title")).toBeInTheDocument();
    expect(api.requests).toEqual([]);
  });

  it("folds the routines into one line, and pauses, resumes and deletes one", async () => {
    useFakeActivityApi({
      routines: [makeRoutine(), makeRoutine({ id: "b", title: "Yoga", isPaused: true })],
    });
    const section = await renderToday();
    const user = userEvent.setup();

    expect(await within(section).findByText("2 routines")).toBeInTheDocument();
    expect(within(section).getByText(/1 paused/)).toBeInTheDocument();
    await showRoutines(section);
    const run = within(section).getAllByRole("listitem")[0];
    expect(run).toHaveTextContent("Morning runEvery day30m");

    await user.click(within(section).getByRole("button", { name: "Pause Morning run" }));
    await waitFor(() => {
      expect(
        within(section).getByRole("button", { name: "Resume Morning run" }),
      ).toBeInTheDocument();
    });

    await user.click(within(section).getByRole("button", { name: "Delete Yoga" }));
    expect(within(section).getByText(/Activities it already added stay/)).toBeInTheDocument();
    await user.click(within(section).getByRole("button", { name: "Delete" }));
    await waitFor(() => {
      expect(within(section).queryByText("Yoga")).not.toBeInTheDocument();
    });
  });

  it("edits a routine's days", async () => {
    const api = useFakeActivityApi({ routines: [makeRoutine()] });
    const section = await renderToday();
    const user = userEvent.setup();

    await showRoutines(section);
    await user.click(within(section).getByRole("button", { name: "Edit Morning run" }));
    const form = within(section).getByRole("form", { name: "Edit Morning run" });
    await user.click(within(form).getByRole("checkbox", { name: "Sat" }));
    await user.click(within(form).getByRole("checkbox", { name: "Sun" }));
    await user.click(within(form).getByRole("button", { name: "Save changes" }));

    await waitFor(() => {
      expect(within(section).getByText("Weekdays")).toBeInTheDocument();
    });
    expect(api.requests).toContainEqual({
      method: "PATCH",
      path: "/v1/routines/0194f0c2-0000-7000-8000-000000000899",
      body: { title: "Morning run", minutes: 30, categoryId: null, weekdays: [1, 2, 3, 4, 5] },
    });
  });
});
