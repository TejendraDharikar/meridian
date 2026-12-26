import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { MetricsScreen } from "@/features/metrics/components/metrics-screen";
import { useFakeMetricApi } from "@tests/support/fake-metric-api";
import { makeMetric } from "@tests/support/metric-fixtures";
import { renderWithProviders } from "@tests/support/render-with-providers";

describe("metric library", () => {
  it("adds a metric with its unit and goal in one tap, then stops offering it", async () => {
    const { requests } = useFakeMetricApi({ metrics: [makeMetric({ name: "Mood", unit: "1-5" })] });
    renderWithProviders(<MetricsScreen />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Library" }));
    expect(screen.queryByRole("button", { name: /^Add Mood/ })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^Add Water/ }));

    expect(await screen.findByRole("article", { name: "Water" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Add Water/ })).not.toBeInTheDocument();
    expect(requests[0]?.body).toEqual({
      name: "Water",
      unit: "glasses",
      goalMin: 8,
      goalMax: null,
    });
  });

  it("says so when logging a value reaches the goal", async () => {
    useFakeMetricApi({ metrics: [makeMetric({ name: "Water", unit: "glasses", goalMin: 8 })] });
    renderWithProviders(<MetricsScreen />);
    const user = userEvent.setup();
    const card = await screen.findByRole("article", { name: "Water" });

    await user.type(within(card).getByRole("spinbutton"), "8");
    await user.click(within(card).getByRole("button", { name: "Log" }));

    expect(await within(card).findByText("Goal reached today")).toBeInTheDocument();
  });
});
