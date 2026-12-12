import { screen, userEvent, waitFor } from "@testing-library/react-native";
import { TodayScreen } from "@/features/today/today-screen";
import { makeActivity, problem } from "@tests/support/api-data";
import { createFakeDay } from "@tests/support/fake-day";
import { renderScreen } from "@tests/support/render";
import { makeSession } from "@tests/support/session";

async function renderDay(day: ReturnType<typeof createFakeDay>) {
  const app = await renderScreen(<TodayScreen />, { session: makeSession(), answer: day.answer });
  await screen.findByText(/of \d+ done/);
  return app;
}

async function tick(name: string) {
  await userEvent.setup().press(screen.getByRole("checkbox", { name }));
}

// Longer than the first retry's one-second wait.
const RETRY_WAIT_MS = 2500;

describe("ticking activities on Today", () => {
  it("ticks an activity done and saves it", async () => {
    const read = makeActivity({ title: "Read", minutes: 90 });
    const day = createFakeDay([makeActivity({ title: "Run", isDone: true }), read]);
    const { sent } = await renderDay(day);

    await tick("Read, 1h 30m");

    expect(await screen.findByText("2 of 2 done")).toBeOnTheScreen();
    expect(screen.getByRole("checkbox", { name: "Read, 1h 30m", checked: true })).toBeOnTheScreen();
    const save = sent.find((request) => request.method === "PATCH");
    expect(save?.path).toBe(`/v1/activities/${read.id}`);
    expect(JSON.parse(save?.body ?? "")).toEqual({ isDone: true });
    await waitFor(() => {
      expect(day.saved.get(read.id)?.isDone).toBe(true);
    });
  });

  it("unticks an activity that was done", async () => {
    const run = makeActivity({ title: "Run", minutes: 30, isDone: true });
    const day = createFakeDay([run]);
    await renderDay(day);

    await tick("Run, 30m");

    expect(await screen.findByText("0 of 1 done")).toBeOnTheScreen();
    await waitFor(() => {
      expect(day.saved.get(run.id)?.isDone).toBe(false);
    });
  });

  it("shows the tick before the server answers", async () => {
    let answerSave: (response: Response) => void = () => undefined;
    const day = createFakeDay([makeActivity({ title: "Run", minutes: 30 })], (request) =>
      request.method === "PATCH"
        ? new Promise<Response>((resolve) => {
            answerSave = resolve;
          })
        : undefined,
    );
    await renderDay(day);

    await tick("Run, 30m");

    expect(screen.getByRole("checkbox", { name: "Run, 30m", checked: true })).toBeOnTheScreen();
    expect(screen.getByText("1 of 1 done")).toBeOnTheScreen();
    answerSave(problem(500, "Internal Server Error", "Something went wrong on our side."));
    expect(
      await screen.findByRole("checkbox", { name: "Run, 30m", checked: false }),
    ).toBeOnTheScreen();
  });

  it("puts the tick back and says why when the server refuses it", async () => {
    const day = createFakeDay([makeActivity({ title: "Run", minutes: 30 })], (request) =>
      request.method === "PATCH"
        ? problem(500, "Internal Server Error", "Something went wrong on our side.")
        : undefined,
    );
    await renderDay(day);

    await tick("Run, 30m");

    expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong on our side.");
    expect(screen.getByRole("checkbox", { name: "Run, 30m", checked: false })).toBeOnTheScreen();
    expect(screen.getByText("0 of 1 done")).toBeOnTheScreen();
  });

  it("sends a tick again by itself after a dropped connection", async () => {
    let dropNext = true;
    const day = createFakeDay([makeActivity({ title: "Run", minutes: 30 })], (request) => {
      if (request.method !== "PATCH" || !dropNext) return undefined;
      dropNext = false;
      return Promise.reject(new TypeError("Network request failed"));
    });
    const { sent } = await renderDay(day);

    await tick("Run, 30m");

    expect(screen.getByRole("checkbox", { name: "Run, 30m", checked: true })).toBeOnTheScreen();
    await waitFor(
      () => {
        expect(sent.filter((request) => request.method === "PATCH")).toHaveLength(2);
      },
      { timeout: RETRY_WAIT_MS },
    );
    expect(
      await screen.findByRole("checkbox", { name: "Run, 30m", checked: true }),
    ).toBeOnTheScreen();
    expect(screen.queryByRole("alert")).not.toBeOnTheScreen();
  });

  it("keeps another row's tick when one save fails", async () => {
    const run = makeActivity({ title: "Run", minutes: 30 });
    const read = makeActivity({ title: "Read", minutes: 90 });
    const day = createFakeDay([run, read], (request) =>
      request.method === "PATCH" && request.path.endsWith(run.id)
        ? problem(500, "Internal Server Error", "Something went wrong on our side.")
        : undefined,
    );
    await renderDay(day);

    await tick("Read, 1h 30m");
    await tick("Run, 30m");

    expect(await screen.findByRole("alert")).toBeOnTheScreen();
    expect(screen.getByRole("checkbox", { name: "Read, 1h 30m", checked: true })).toBeOnTheScreen();
    expect(screen.getByRole("checkbox", { name: "Run, 30m", checked: false })).toBeOnTheScreen();
  });

  it("names an activity without minutes by its title alone", async () => {
    await renderDay(createFakeDay([makeActivity({ title: "Call home", minutes: 0 })]));

    expect(screen.getByRole("checkbox", { name: "Call home", checked: false })).toBeOnTheScreen();
  });
});
