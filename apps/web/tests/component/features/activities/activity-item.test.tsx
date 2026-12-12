import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";
import { ActivityItem } from "@/features/activities/components/activity-item";
import { EXERCISE, makeActivity, TEST_DAY } from "@tests/support/activity-fixtures";
import { apiUrl } from "@tests/support/api-url";
import { useFakeActivityApi } from "@tests/support/fake-activity-api";
import { problem, PROBLEM_HEADERS } from "@tests/support/fixtures";
import { server } from "@tests/support/msw-server";
import { renderWithProviders } from "@tests/support/render-with-providers";

function renderItem(
  activity = makeActivity({ title: "Run", categoryId: EXERCISE.id }),
  today = TEST_DAY,
) {
  const onTick = vi.fn(() => Promise.resolve());
  renderWithProviders(
    <ul>
      <ActivityItem
        activity={activity}
        category={EXERCISE}
        today={today}
        isWaiting={false}
        onTick={onTick}
      />
    </ul>,
  );
  return { activity, onTick };
}

describe("ActivityItem", () => {
  it("shows the category and minutes and reports a tick", async () => {
    useFakeActivityApi({});
    const { activity, onTick } = renderItem();

    expect(screen.getByText("Exercise")).toBeInTheDocument();
    expect(screen.getByText("30m")).toBeInTheDocument();
    await userEvent.setup().click(screen.getByLabelText("Run"));

    expect(onTick).toHaveBeenCalledWith(activity, true);
  });

  it("asks before deleting, and can keep the activity", async () => {
    const { requests } = useFakeActivityApi({});
    renderItem();
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "Delete Run" }));
    expect(screen.getByText("Delete “Run”?")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Keep it" }));

    expect(screen.getByLabelText("Run")).toBeInTheDocument();
    expect(requests).toEqual([]);
  });

  it("deletes after confirmation", async () => {
    const { requests } = useFakeActivityApi({});
    const { activity } = renderItem();
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "Delete Run" }));
    await user.click(screen.getByRole("button", { name: "Delete" }));

    await waitFor(() => {
      expect(requests).toEqual([
        { method: "DELETE", path: `/v1/activities/${activity.id}`, body: undefined },
      ]);
    });
  });

  it("shows an error when the delete fails", async () => {
    useFakeActivityApi({});
    server.use(
      http.delete(apiUrl("/v1/activities/:activityId"), () =>
        HttpResponse.json(problem(403, "Forbidden", { detail: "This activity is locked" }), {
          status: 403,
          headers: PROBLEM_HEADERS,
        }),
      ),
    );
    renderItem();
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "Delete Run" }));
    await user.click(screen.getByRole("button", { name: "Delete" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("This activity is locked");
  });

  it("switches to an edit form and back", async () => {
    useFakeActivityApi({ categories: [EXERCISE] });
    renderItem();
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "Edit Run" }));
    expect(screen.getByRole("form", { name: "Edit Run" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(screen.getByLabelText("Run")).toBeInTheDocument();
  });

  it("moves an unfinished activity to tomorrow, or to today from a past day", async () => {
    const api = useFakeActivityApi({});
    const today = renderItem(makeActivity({ id: "a1", title: "Run" }));
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "Move to tomorrow: Run" }));

    await waitFor(() => {
      expect(api.requests).toContainEqual({
        method: "PATCH",
        path: `/v1/activities/${today.activity.id}`,
        body: { date: "2026-11-29" },
      });
    });
  });

  it("offers Move to today for a past day and nothing for a done activity", () => {
    useFakeActivityApi({});
    renderItem(makeActivity({ title: "Late", date: "2026-11-20" }));
    renderItem(makeActivity({ title: "Finished", isDone: true }));

    expect(screen.getByRole("button", { name: "Move to today: Late" })).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /^Move to .*: Finished$/ }),
    ).not.toBeInTheDocument();
  });
});
