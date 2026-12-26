import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, type HttpHandler, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BodyView } from "@/features/body/components/body-view";
import type { BodyProfile } from "@/features/body/types";
import type { Metric, MetricEntry } from "@/features/metrics/types";
import { addDays } from "@/lib/calendar-date";
import { apiUrl } from "@tests/support/api-url";
import { EMPTY_BODY_PROFILE, FILLED_BODY_PROFILE } from "@tests/support/body-fixtures";
import { useFakeMetricApi } from "@tests/support/fake-metric-api";
import { problem, PROBLEM_HEADERS } from "@tests/support/fixtures";
import { makeEntry, makeMetric } from "@tests/support/metric-fixtures";
import { server } from "@tests/support/msw-server";
import { renderWithProviders } from "@tests/support/render-with-providers";

const TODAY = "2026-12-28";
const WEIGHT = makeMetric({ name: "Weight", unit: "kg" });
/** Down half a kilogram a week to 77 kg today. */
const WEIGHT_ENTRIES = [0, 1, 2, 3].map((week) =>
  makeEntry({ metricId: WEIGHT.id, date: addDays(TODAY, -7 * week), value: 77 + week / 2 }),
);

const save = vi.fn<(body: unknown) => void>();
beforeEach(() => {
  save.mockReset();
});

function serverError() {
  return HttpResponse.json(problem(500, "Internal Server Error"), {
    status: 500,
    headers: PROBLEM_HEADERS,
  });
}

/** Shows the page over fakes. Handlers in `failing` win over them. */
function useBody(
  profile: BodyProfile,
  metrics: Metric[] = [WEIGHT],
  entries: MetricEntry[] = WEIGHT_ENTRIES,
  failing: HttpHandler[] = [],
) {
  const fake = useFakeMetricApi({ metrics, entries });
  server.use(
    http.get(apiUrl("/v1/body-profile"), () => HttpResponse.json(profile)),
    http.put(apiUrl("/v1/body-profile"), async ({ request }) => {
      const body = await request.json();
      save(body);
      return HttpResponse.json(body);
    }),
  );
  server.use(...failing);
  renderWithProviders(<BodyView today={TODAY} />);
  return fake;
}

describe("BodyView", () => {
  it("shows the weight, when the goal comes within reach, and the numbers", async () => {
    useBody(FILLED_BODY_PROFILE);

    const weight = await screen.findByRole("region", { name: "Your weight" });
    expect(weight).toHaveTextContent("77 kg");
    expect(weight).toHaveTextContent(
      "Your trend is 0.5 kg a week down. If it goes on, you reach 75 kg around 25 Jan 2027.",
    );
    const numbers = screen.getByRole("region", { name: "Your numbers" });
    expect(numbers).toHaveTextContent("25.1");
    expect(numbers).toHaveTextContent("Above the healthy range");
    expect(numbers).toHaveTextContent("57–76 kg");
    expect(numbers).toHaveTextContent("To lose weight slowly");
    expect(numbers).toHaveTextContent("not medical advice");
  });

  it("starts with nothing, says what to add, and saves the details in small units", async () => {
    const user = userEvent.setup();
    useBody(EMPTY_BODY_PROFILE, [], []);

    expect(
      await screen.findByText(
        "Add your weight, height, birth date, sex and activity level to see your numbers.",
      ),
    ).toBeInTheDocument();
    await user.type(screen.getByLabelText("Height (cm)"), "172,5");
    await user.type(screen.getByLabelText("Birth date"), "1996-05-10");
    await user.selectOptions(screen.getByLabelText(/^Sex/), "Female");
    await user.type(screen.getByLabelText("Goal weight (kg)"), "61.5");
    await user.click(screen.getByRole("button", { name: "Save details" }));

    await waitFor(() => {
      expect(save).toHaveBeenCalledWith({
        heightMillimeters: 1725,
        birthDate: "1996-05-10",
        sex: "FEMALE",
        activityLevel: null,
        goalWeightGrams: 61_500,
      });
    });
    expect(await screen.findByRole("button", { name: "Edit details" })).toBeInTheDocument();
    expect(screen.getByText("172.5 cm")).toBeInTheDocument();
    expect(screen.getByText("10 May 1996")).toBeInTheDocument();
  });

  it("explains impossible details and sends nothing", async () => {
    const user = userEvent.setup();
    useBody(EMPTY_BODY_PROFILE);

    await user.type(await screen.findByLabelText("Height (cm)"), "1.72");
    await user.type(screen.getByLabelText("Birth date"), "2027-01-01");
    await user.type(screen.getByLabelText("Goal weight (kg)"), "abc");
    await user.click(screen.getByRole("button", { name: "Save details" }));

    expect(await screen.findByText("Enter a height from 50 to 250 cm")).toBeInTheDocument();
    expect(screen.getByText("Enter a date between 1900 and today")).toBeInTheDocument();
    expect(screen.getByText("Enter a weight from 20 to 400 kg")).toBeInTheDocument();
    expect(save).not.toHaveBeenCalled();
  });

  it("keeps the form open with the reason when saving fails", async () => {
    const user = userEvent.setup();
    useBody(EMPTY_BODY_PROFILE);
    server.use(http.put(apiUrl("/v1/body-profile"), serverError));

    await user.type(await screen.findByLabelText("Height (cm)"), "172");
    await user.click(screen.getByRole("button", { name: "Save details" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/try again/i);
    expect(screen.getByLabelText("Height (cm)")).toHaveValue("172");
  });

  it("starts tracking weight and a measurement as ordinary metrics", async () => {
    const user = userEvent.setup();
    const { requests } = useBody(FILLED_BODY_PROFILE, [], []);

    await user.click(await screen.findByRole("button", { name: "Start tracking weight" }));
    expect(await screen.findByLabelText("Today's Weight")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Add waist" }));

    const waist = await screen.findByRole("article", { name: "Waist" });
    expect(within(waist).getByLabelText("Today's Waist")).toBeInTheDocument();
    expect(requests.map((request) => request.body)).toEqual([
      { name: "Weight", unit: "kg", goalMin: null, goalMax: null },
      { name: "Waist", unit: "cm", goalMin: null, goalMax: null },
    ]);
  });

  it("warns about a goal below the healthy range instead of suggesting less food", async () => {
    useBody({ ...FILLED_BODY_PROFILE, goalWeightGrams: 45_000 });

    expect(await screen.findByText(/below the healthy range for your height/)).toBeInTheDocument();
    expect(screen.getByText("To keep your weight")).toBeInTheDocument();
  });

  it("shows a child no adult formulas", async () => {
    useBody({ ...FILLED_BODY_PROFILE, birthDate: "2012-01-01" });

    expect(await screen.findByText(/only for adults/)).toBeInTheDocument();
    expect(screen.queryByText("Body mass index (BMI)")).not.toBeInTheDocument();
    expect(screen.queryByText("Suggested food a day")).not.toBeInTheDocument();
  });

  it("converts pounds", async () => {
    const pounds = { ...WEIGHT, unit: "lb" };
    useBody(
      FILLED_BODY_PROFILE,
      [pounds],
      [makeEntry({ metricId: WEIGHT.id, date: TODAY, value: 170 })],
    );

    // 170 lb is 77.1 kg.
    expect(await screen.findByText("25.2")).toBeInTheDocument();
  });

  it("asks for kg or lb when the weight has another unit", async () => {
    useBody(FILLED_BODY_PROFILE, [{ ...WEIGHT, unit: "stone" }]);

    expect(await screen.findByText(/change the unit of your Weight metric/)).toBeInTheDocument();
    expect(screen.queryByText("Body mass index (BMI)")).not.toBeInTheDocument();
  });

  it("offers to try again when the details could not load", async () => {
    useBody(FILLED_BODY_PROFILE, [WEIGHT], WEIGHT_ENTRIES, [
      http.get(apiUrl("/v1/body-profile"), serverError),
    ]);

    expect(await screen.findByText(/We could not load your body details/)).toBeInTheDocument();
  });
});
