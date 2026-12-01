import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { PlanRow } from "@/features/plans/components/plan-row";
import { PlanForm } from "@/features/plans/components/plan-form";
import { computeTimelineWindow, monthTicks } from "@/features/plans/timeline";
import { useFakePlanApi } from "@tests/support/fake-plan-api";
import { makePlan } from "@tests/support/plan-fixtures";
import { renderWithProviders } from "@tests/support/render-with-providers";

const TODAY = "2026-11-28";

function renderRow(plan = makePlan({ title: "Trek", description: "Pack boots" })) {
  const window = computeTimelineWindow([plan], TODAY);
  const onSetCompleted = vi.fn();
  renderWithProviders(
    <ul>
      <PlanRow
        plan={plan}
        index={0}
        today={TODAY}
        window={window}
        ticks={monthTicks(window)}
        onSetCompleted={onSetCompleted}
      />
    </ul>,
  );
  return { plan, onSetCompleted };
}

describe("PlanRow", () => {
  it("reports a completion toggle and shows the notes", async () => {
    useFakePlanApi({});
    const { plan, onSetCompleted } = renderRow();

    expect(screen.getByText("Pack boots")).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", { name: "Mark Trek done" }));

    expect(onSetCompleted).toHaveBeenCalledWith(plan, true);
  });

  it("offers to reopen a done plan", async () => {
    useFakePlanApi({});
    const { plan, onSetCompleted } = renderRow(makePlan({ title: "Trek", status: "DONE" }));

    await userEvent.setup().click(screen.getByRole("button", { name: "Reopen Trek" }));

    expect(onSetCompleted).toHaveBeenCalledWith(plan, false);
  });

  it("deletes after confirmation", async () => {
    const { requests } = useFakePlanApi({});
    const { plan } = renderRow();
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "Delete Trek" }));
    await user.click(screen.getByRole("button", { name: "Delete" }));

    await waitFor(() => {
      expect(requests).toEqual([
        { method: "DELETE", path: `/v1/plans/${plan.id}`, body: undefined },
      ]);
    });
  });

  it("edits in place, clearing the notes with null", async () => {
    const { requests } = useFakePlanApi({ plans: [makePlan({ title: "Trek" })] });
    const { plan } = renderRow();
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "Edit Trek" }));
    await user.clear(screen.getByLabelText("Notes (optional)"));
    await user.clear(screen.getByLabelText("Title"));
    await user.type(screen.getByLabelText("Title"), "Long trek");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => {
      expect(requests).toEqual([
        {
          method: "PATCH",
          path: `/v1/plans/${plan.id}`,
          body: {
            title: "Long trek",
            startDate: plan.startDate,
            endDate: plan.endDate,
            description: null,
          },
        },
      ]);
    });
  });
});

describe("PlanForm", () => {
  it("refuses an end date before the start date and a blank title", async () => {
    const { requests } = useFakePlanApi({});
    renderWithProviders(<PlanForm today={TODAY} />);
    const user = userEvent.setup();

    await user.clear(screen.getByLabelText("End date"));
    await user.type(screen.getByLabelText("End date"), "2026-11-01");
    await user.click(screen.getByRole("button", { name: "Add plan" }));

    expect(await screen.findByText("Enter a title")).toBeInTheDocument();
    expect(screen.getByText("Choose an end date on or after the start date")).toBeInTheDocument();
    expect(requests).toEqual([]);
  });
});
