import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { WeeklyReview } from "@/features/insights/components/weekly-review";
import type { Insights } from "@/features/insights/types";
import { apiUrl } from "@tests/support/api-url";
import { makeInsights, NOTHING } from "@tests/support/insight-fixtures";
import { server } from "@tests/support/msw-server";
import { renderWithProviders } from "@tests/support/render-with-providers";

const MONDAY = "2026-12-28";
const NEXT_MONDAY = "2027-01-04";
const THURSDAY = "2026-12-31";

/** Answers with `insights` and records what was asked for. */
function useReviewApi(insights: Insights = makeInsights()) {
  const asked: string[] = [];
  server.use(
    http.get(apiUrl("/v1/insights"), ({ request }) => {
      asked.push(new URL(request.url).search);
      return HttpResponse.json(insights);
    }),
  );
  return asked;
}

const heading = () => screen.findByRole("heading", { name: "Your week" });

describe("WeeklyReview", () => {
  it("sums up last week and links to its charts", async () => {
    const asked = useReviewApi();
    renderWithProviders(<WeeklyReview today={MONDAY} />);

    expect(await heading()).toBeInTheDocument();
    expect(screen.getByText("21 Dec – 27 Dec")).toBeInTheDocument();
    expect(
      screen.getByText("You did 6 activities, 1 more than the week before."),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "See the charts" })).toHaveAttribute(
      "href",
      "/insights?week=2026-12-21",
    );
    expect(asked).toEqual(["?period=WEEK&date=2026-12-21"]);
  });

  it("stays closed for that week only", async () => {
    useReviewApi();
    const { unmount } = renderWithProviders(<WeeklyReview today={MONDAY} />);
    await userEvent.setup().click(await screen.findByRole("button", { name: "Close your week" }));
    expect(screen.queryByRole("heading")).not.toBeInTheDocument();
    unmount();

    const asked = useReviewApi();
    const tuesday = renderWithProviders(<WeeklyReview today="2026-12-29" />);
    expect(screen.queryByRole("heading")).not.toBeInTheDocument();
    expect(asked).toEqual([]);
    tuesday.unmount();

    renderWithProviders(<WeeklyReview today={NEXT_MONDAY} />);
    expect(await heading()).toBeInTheDocument();
  });

  it("asks for nothing later in the week", () => {
    const asked = useReviewApi();
    renderWithProviders(<WeeklyReview today={THURSDAY} />);

    expect(screen.queryByRole("heading")).not.toBeInTheDocument();
    expect(asked).toEqual([]);
  });

  it.each([
    ["nothing was logged", () => HttpResponse.json(makeInsights({ totals: NOTHING }))],
    ["it cannot load", () => HttpResponse.error()],
  ])("shows nothing when %s", async (_, answer) => {
    let isAnswered = false;
    server.use(
      http.get(apiUrl("/v1/insights"), () => {
        isAnswered = true;
        return answer();
      }),
    );
    const { queryClient } = renderWithProviders(<WeeklyReview today={MONDAY} />);

    await waitFor(() => {
      expect(isAnswered && queryClient.isFetching() === 0).toBe(true);
    });
    expect(screen.queryByRole("heading")).not.toBeInTheDocument();
  });
});
