import { onlineManager } from "@tanstack/react-query";
import { act, fireEvent, screen, userEvent, waitFor } from "@testing-library/react-native";
import { TodayScreen } from "@/features/today/today-screen";
import { addDays, todayInTimeZone } from "@/lib/dates";
import { makeActivity, problem, USER } from "@tests/support/api-data";
import { answerAlerts } from "@tests/support/alerts";
import { answerDatePickerWith } from "@tests/support/date-picker";
import { fieldProblem } from "@tests/support/fake-account";
import { createFakeDay, HEALTH } from "@tests/support/fake-day";
import type { SentRequest } from "@tests/support/fake-fetch";
import { renderScreen } from "@tests/support/render";
import { makeSession } from "@tests/support/session";
import { waitForListUpdates } from "@tests/support/wait";

const RUN = "Run, 30m";

const TOMORROW = addDays(todayInTimeZone(USER.timeZone), 1);

const isPatch = (request: SentRequest) => request.method === "PATCH";
const isDelete = (request: SentRequest) => request.method === "DELETE";

async function renderDay(day: ReturnType<typeof createFakeDay>) {
  const app = await renderScreen(<TodayScreen />, { session: makeSession(), answer: day.answer });
  await screen.findByRole("checkbox", { name: RUN });
  return app;
}

async function longPress(name: string) {
  await fireEvent(screen.getByRole("checkbox", { name }), "longPress");
}

async function editTo(title: string, minutes: string) {
  const user = userEvent.setup();
  await user.clear(screen.getByLabelText("Title"));
  await user.type(screen.getByLabelText("Title"), title);
  await user.clear(screen.getByLabelText("Minutes (optional)"));
  if (minutes) await user.type(screen.getByLabelText("Minutes (optional)"), minutes);
  await user.press(screen.getByRole("button", { name: "Save" }));
}

afterEach(async () => {
  jest.restoreAllMocks();
  await waitForListUpdates();
  onlineManager.setOnline(true);
});

describe("editing an activity on Today", () => {
  it("opens the form filled in from a long press, and saves the changes", async () => {
    const day = createFakeDay([makeActivity({ title: "Run", minutes: 30 })]);
    const { sent } = await renderDay(day);
    answerAlerts("Edit");

    await longPress(RUN);

    expect(screen.getByLabelText("Title")).toHaveDisplayValue("Run");
    expect(screen.getByLabelText("Minutes (optional)")).toHaveDisplayValue("30");
    expect(screen.queryByRole("button", { name: "Add with details" })).not.toBeOnTheScreen();

    await editTo("Long run", "60");

    expect(await screen.findByRole("checkbox", { name: "Long run, 1h" })).toBeOnTheScreen();
    await waitFor(() => {
      expect(screen.queryByLabelText("Title")).not.toBeOnTheScreen();
    });
    const patch = sent.find((request) => request.method === "PATCH");
    expect(JSON.parse(patch?.body ?? "")).toEqual({ title: "Long run", minutes: 60 });
  });

  it("clears the minutes when the field is emptied", async () => {
    const { sent } = await renderDay(createFakeDay([makeActivity({ title: "Run", minutes: 30 })]));
    answerAlerts("Edit");
    await longPress(RUN);

    await editTo("Run", "");

    expect(await screen.findByRole("checkbox", { name: "Run" })).toBeOnTheScreen();
    const patch = sent.find((request) => request.method === "PATCH");
    expect(JSON.parse(patch?.body ?? "")).toEqual({ title: "Run", minutes: 0 });
  });

  it("keeps the form open with the server's reason when it refuses", async () => {
    const day = createFakeDay([makeActivity({ title: "Run", minutes: 30 })], (request) =>
      request.method === "PATCH"
        ? problem(500, "Internal Server Error", "Something went wrong on our side.")
        : undefined,
    );
    await renderDay(day);
    answerAlerts("Edit");
    await longPress(RUN);

    await editTo("Long run", "60");

    expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong on our side.");
    expect(screen.getByLabelText("Title")).toHaveDisplayValue("Long run");
    expect(screen.getByRole("checkbox", { name: RUN })).toBeOnTheScreen();
  });

  it("offline, takes it out of its category at once", async () => {
    const run = makeActivity({ title: "Run", minutes: 30, categoryId: HEALTH.id });
    const day = createFakeDay([run]);
    await renderScreen(<TodayScreen />, { session: makeSession(), answer: day.answer });
    await screen.findByRole("checkbox", { name: "Run, 30m, Health" });
    await act(() => {
      onlineManager.setOnline(false);
    });
    answerAlerts("Edit");
    await longPress("Run, 30m, Health");
    const user = userEvent.setup();

    expect(screen.getByRole("radio", { name: "Health", checked: true })).toBeOnTheScreen();
    await user.press(screen.getByRole("radio", { name: "None" }));
    await user.press(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByRole("checkbox", { name: RUN })).toBeOnTheScreen();
    await act(() => {
      onlineManager.setOnline(true);
    });
    await waitFor(() => {
      expect(day.saved.get(run.id)?.categoryId).toBeNull();
    });
  });

  it("offers Edit and Delete to screen readers too", async () => {
    await renderDay(createFakeDay([makeActivity({ title: "Run", minutes: 30 })]));

    await fireEvent(screen.getByRole("checkbox", { name: RUN }), "accessibilityAction", {
      nativeEvent: { actionName: "edit" },
    });

    expect(screen.getByLabelText("Title")).toHaveDisplayValue("Run");
  });
});

describe("moving an activity to another day", () => {
  async function moveRunToTomorrow() {
    const user = userEvent.setup();
    answerAlerts("Edit");
    await longPress(RUN);
    answerDatePickerWith(TOMORROW);
    await user.press(screen.getByRole("button", { name: /^Date, / }));
    await user.press(screen.getByRole("button", { name: "Save" }));
    return user;
  }

  it("takes it off today and shows it on the chosen day", async () => {
    const day = createFakeDay([makeActivity({ title: "Run", minutes: 30 })]);
    const { sent } = await renderDay(day);

    const user = await moveRunToTomorrow();

    await waitFor(() => {
      expect(screen.queryByRole("checkbox", { name: RUN })).not.toBeOnTheScreen();
    });
    expect(JSON.parse(sent.find(isPatch)?.body ?? "")).toEqual({
      title: "Run",
      minutes: 30,
      date: TOMORROW,
    });
    await user.press(screen.getByRole("button", { name: "Next day" }));
    expect(await screen.findByRole("checkbox", { name: RUN })).toBeOnTheScreen();
  });

  it("offline, shows it on the chosen day at once and sends it once back online", async () => {
    const run = makeActivity({ title: "Run", minutes: 30 });
    const day = createFakeDay([run]);
    const { sent } = await renderDay(day);
    const user = userEvent.setup();
    // Tomorrow is opened once while online, so the phone has it.
    await user.press(screen.getByRole("button", { name: "Next day" }));
    await user.press(screen.getByRole("button", { name: "Back to today" }));
    await screen.findByRole("checkbox", { name: RUN });
    await act(() => {
      onlineManager.setOnline(false);
    });

    await moveRunToTomorrow();

    expect(screen.queryByRole("checkbox", { name: RUN })).not.toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Next day" }));
    expect(await screen.findByRole("checkbox", { name: RUN })).toBeOnTheScreen();
    expect(sent.some(isPatch)).toBe(false);

    await act(() => {
      onlineManager.setOnline(true);
    });

    await waitFor(() => {
      expect(day.saved.get(run.id)?.date).toBe(TOMORROW);
    });
  });

  it("shows the server's reason at the date, and keeps the activity on today", async () => {
    const day = createFakeDay([makeActivity({ title: "Run", minutes: 30 })], (request) =>
      isPatch(request) ? fieldProblem("date", "Choose another day.") : undefined,
    );
    await renderDay(day);

    await moveRunToTomorrow();

    expect(await screen.findByText("Choose another day.")).toBeOnTheScreen();
    expect(screen.getByRole("checkbox", { name: RUN })).toBeOnTheScreen();
  });
});

describe("deleting an activity on Today", () => {
  it("asks first, then removes it", async () => {
    const day = createFakeDay([makeActivity({ title: "Run", minutes: 30 })]);
    const { sent } = await renderDay(day);
    const alert = answerAlerts("Delete", "Delete");

    await longPress(RUN);

    expect(alert).toHaveBeenLastCalledWith("Delete this activity?", "Run", expect.any(Array));
    await waitFor(() => {
      expect(screen.queryByRole("checkbox", { name: RUN })).not.toBeOnTheScreen();
    });
    await waitFor(() => {
      expect(day.saved.size).toBe(0);
    });
    expect(sent.filter(isDelete)).toHaveLength(1);
  });

  it("does nothing when the delete is cancelled", async () => {
    const { sent } = await renderDay(createFakeDay([makeActivity({ title: "Run", minutes: 30 })]));
    answerAlerts("Delete", "Cancel");

    await longPress(RUN);

    expect(screen.getByRole("checkbox", { name: RUN })).toBeOnTheScreen();
    expect(sent.filter(isDelete)).toEqual([]);
  });

  it("brings the activity back and says so when the delete fails", async () => {
    const day = createFakeDay([makeActivity({ title: "Run", minutes: 30 })], (request) =>
      isDelete(request)
        ? problem(500, "Internal Server Error", "Something went wrong on our side.")
        : undefined,
    );
    await renderDay(day);
    answerAlerts("Delete", "Delete");

    await longPress(RUN);

    expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong on our side.");
    expect(screen.getByRole("checkbox", { name: RUN })).toBeOnTheScreen();
  });

  it("counts an activity already deleted elsewhere as deleted", async () => {
    const run = makeActivity({ title: "Run", minutes: 30 });
    const day = createFakeDay([run]);
    await renderDay(day);
    day.saved.delete(run.id);
    answerAlerts("Delete", "Delete");

    await longPress(RUN);

    await waitFor(() => {
      expect(screen.queryByRole("checkbox", { name: RUN })).not.toBeOnTheScreen();
    });
    expect(screen.queryByRole("alert")).not.toBeOnTheScreen();
  });

  it("offline, removes it at once and deletes it once back online", async () => {
    const day = createFakeDay([makeActivity({ title: "Run", minutes: 30 })]);
    const { sent } = await renderDay(day);
    await act(() => {
      onlineManager.setOnline(false);
    });
    answerAlerts("Delete", "Delete");

    await longPress(RUN);

    await waitFor(() => {
      expect(screen.queryByRole("checkbox", { name: RUN })).not.toBeOnTheScreen();
    });
    expect(sent.filter(isDelete)).toEqual([]);

    await act(() => {
      onlineManager.setOnline(true);
    });

    await waitFor(() => {
      expect(day.saved.size).toBe(0);
    });
  });
});
