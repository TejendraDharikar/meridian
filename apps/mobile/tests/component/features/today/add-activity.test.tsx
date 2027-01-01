import { screen, userEvent, waitFor } from "@testing-library/react-native";
import { TodayScreen } from "@/features/today/today-screen";
import { todayInTimeZone } from "@/lib/dates";
import { makeActivity, problem, USER } from "@tests/support/api-data";
import { createFakeDay, HEALTH } from "@tests/support/fake-day";
import type { SentRequest } from "@tests/support/fake-fetch";
import { renderScreen } from "@tests/support/render";
import { makeSession } from "@tests/support/session";
import { RETRY_WAIT_MS } from "@tests/support/wait";

const UUID_V7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

const isCreate = (request: SentRequest) =>
  request.method === "POST" && request.path === "/v1/activities";

/** A create's body as plain fields, without trusting its shape. */
function createdFields(request: SentRequest | undefined): Record<string, unknown> {
  const body: unknown = JSON.parse(request?.body ?? "{}");
  return typeof body === "object" && body !== null ? Object.fromEntries(Object.entries(body)) : {};
}

async function renderDay(day: ReturnType<typeof createFakeDay>) {
  const app = await renderScreen(<TodayScreen />, { session: makeSession(), answer: day.answer });
  await screen.findByRole("button", { name: "Add with details" });
  return app;
}

async function addActivity(title: string, minutes = "") {
  const user = userEvent.setup();
  if (!screen.queryByLabelText("Title")) {
    await user.press(screen.getByRole("button", { name: "Add with details" }));
  }
  if (title) await user.type(screen.getByLabelText("Title"), title);
  if (minutes) await user.type(screen.getByLabelText("Minutes (optional)"), minutes);
  await user.press(screen.getByRole("button", { name: "Add" }));
}

describe("adding an activity on Today", () => {
  it("puts it in an activity category, which the row shows", async () => {
    const { sent } = await renderDay(createFakeDay([]));
    const user = userEvent.setup();
    await user.press(screen.getByRole("button", { name: "Add with details" }));
    await user.type(screen.getByLabelText("Title"), "Run");

    expect(screen.getByRole("radio", { name: "None", checked: true })).toBeOnTheScreen();
    expect(screen.queryByRole("radio", { name: "Food" })).not.toBeOnTheScreen();
    await user.press(screen.getByRole("radio", { name: "Health" }));
    await user.press(screen.getByRole("button", { name: "Add" }));

    expect(await screen.findByRole("checkbox", { name: "Run, Health" })).toBeOnTheScreen();
    expect(createdFields(sent.find(isCreate))).toMatchObject({ categoryId: HEALTH.id });
  });

  it("adds it to today with an ID made on the phone, then closes the form", async () => {
    const day = createFakeDay([makeActivity({ title: "Run", isDone: true })]);
    const { sent } = await renderDay(day);

    await addActivity("  Read  ", "45");

    expect(
      await screen.findByRole("checkbox", { name: "Read, 45m", checked: false }),
    ).toBeOnTheScreen();
    expect(await screen.findByText("1 of 2 done")).toBeOnTheScreen();
    await waitFor(() => {
      expect(screen.queryByLabelText("Title")).not.toBeOnTheScreen();
    });
    const fields = createdFields(sent.find(isCreate));
    expect(fields.id).toMatch(UUID_V7);
    expect(fields).toEqual({
      id: fields.id,
      date: todayInTimeZone(USER.timeZone),
      title: "Read",
      minutes: 45,
    });
  });

  it("adds an activity without minutes", async () => {
    const day = createFakeDay([]);
    await renderDay(day);

    await addActivity("Call home");

    expect(
      await screen.findByRole("checkbox", { name: "Call home", checked: false }),
    ).toBeOnTheScreen();
    expect([...day.saved.values()].map((activity) => activity.minutes)).toEqual([0]);
  });

  it("names each problem and sends nothing", async () => {
    const day = createFakeDay([]);
    const { sent } = await renderDay(day);

    await addActivity("", "lots");

    expect(screen.getByText("Enter a title")).toBeOnTheScreen();
    expect(screen.getByText("Enter whole minutes, like 30")).toBeOnTheScreen();
    expect(sent.some(isCreate)).toBe(false);
  });

  it("refuses more minutes than a day has", async () => {
    await renderDay(createFakeDay([]));

    await addActivity("Sleep", "1500");

    expect(screen.getByText("A day has at most 1440 minutes")).toBeOnTheScreen();
  });

  it("closes the form without adding on Cancel", async () => {
    const day = createFakeDay([]);
    const { sent } = await renderDay(day);
    const user = userEvent.setup();

    await user.press(screen.getByRole("button", { name: "Add with details" }));
    await user.type(screen.getByLabelText("Title"), "Read");
    await user.press(screen.getByRole("button", { name: "Cancel" }));

    expect(screen.queryByLabelText("Title")).not.toBeOnTheScreen();
    expect(sent.some(isCreate)).toBe(false);
  });

  it("removes the new row and keeps the form when the server refuses it", async () => {
    const day = createFakeDay([], (request) =>
      isCreate(request)
        ? problem(500, "Internal Server Error", "Something went wrong on our side.")
        : undefined,
    );
    await renderDay(day);

    await addActivity("Read", "45");

    expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong on our side.");
    expect(screen.queryByRole("checkbox", { name: "Read, 45m" })).not.toBeOnTheScreen();
    expect(screen.getByLabelText("Title")).toHaveDisplayValue("Read");
  });

  it("sends the same ID again after a dropped connection, so nothing is added twice", async () => {
    let dropNext = true;
    const day = createFakeDay([]);
    const { sent } = await renderScreen(<TodayScreen />, {
      session: makeSession(),
      answer: (request) => {
        if (isCreate(request) && dropNext) {
          dropNext = false;
          // The save reached the server, but the answer was lost on the way back.
          void day.answer(request);
          return Promise.reject(new TypeError("Network request failed"));
        }
        return day.answer(request);
      },
    });
    await screen.findByRole("button", { name: "Add with details" });

    await addActivity("Read", "45");

    // Retried by itself after a second.
    await waitFor(
      () => {
        expect(screen.queryByLabelText("Title")).not.toBeOnTheScreen();
      },
      { timeout: RETRY_WAIT_MS },
    );
    const ids = sent.filter(isCreate).map((request) => createdFields(request).id);
    expect(ids).toHaveLength(2);
    expect(ids[0]).toBe(ids[1]);
    expect(day.saved.size).toBe(1);
  });
});
