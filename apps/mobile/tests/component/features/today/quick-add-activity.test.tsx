import { onlineManager } from "@tanstack/react-query";
import { act, screen, userEvent, waitFor } from "@testing-library/react-native";
import { TodayScreen } from "@/features/today/today-screen";
import { todayInTimeZone } from "@/lib/dates";
import { problem, USER } from "@tests/support/api-data";
import { createFakeDay } from "@tests/support/fake-day";
import { readFields, type SentRequest } from "@tests/support/fake-fetch";
import { renderScreen } from "@tests/support/render";
import { makeSession } from "@tests/support/session";
import { waitForListUpdates } from "@tests/support/wait";

const isCreate = (request: SentRequest) =>
  request.method === "POST" && request.path === "/v1/activities";

const box = () => screen.getByLabelText("New activity");
const add = () => screen.getByRole("button", { name: "Add" });

async function renderDay(day: ReturnType<typeof createFakeDay>) {
  const app = await renderScreen(<TodayScreen />, { session: makeSession(), answer: day.answer });
  await screen.findByLabelText("New activity");
  return { ...app, user: userEvent.setup() };
}

afterEach(async () => {
  await waitForListUpdates();
  onlineManager.setOnline(true);
});

describe("quick add on Today", () => {
  it("adds one title after another to the day", async () => {
    const day = createFakeDay([]);
    const { sent, user } = await renderDay(day);

    await user.type(box(), " Read ");
    await user.press(add());
    expect(box()).toHaveDisplayValue("");
    expect(await screen.findByRole("checkbox", { name: "Read" })).toBeOnTheScreen();
    await waitFor(() => {
      expect(screen.queryByRole("button", { name: "Adding…" })).not.toBeOnTheScreen();
    });
    await user.type(box(), "Stretch", { submitEditing: true });
    expect(await screen.findByRole("checkbox", { name: "Stretch" })).toBeOnTheScreen();

    const [first, second] = sent.filter(isCreate).map(({ body }) => readFields(body));
    expect(first).toEqual({ id: first?.id, date: todayInTimeZone(USER.timeZone), title: "Read" });
    expect(second?.id).not.toBe(first?.id);
  });

  it("adds nothing for a blank title", async () => {
    const { sent, user } = await renderDay(createFakeDay([]));

    await user.type(box(), "   ", { submitEditing: true });

    expect(add()).toBeDisabled();
    expect(sent.some(isCreate)).toBe(false);
  });

  it("brings a refused title back to try again, under the same ID", async () => {
    let isBroken = true;
    const day = createFakeDay([], (request) =>
      isBroken && isCreate(request) ? problem(500, "Internal Server Error", "") : undefined,
    );
    const { sent, user } = await renderDay(day);

    await user.type(box(), "Read");
    await user.press(add());

    expect(await screen.findByText("Could not add “Read”. Please try again.")).toBeOnTheScreen();
    expect(box()).toHaveDisplayValue("Read");

    isBroken = false;
    await user.press(add());

    expect(await screen.findByRole("checkbox", { name: "Read" })).toBeOnTheScreen();
    const [refused, accepted] = sent.filter(isCreate).map(({ body }) => readFields(body).id);
    expect(accepted).toBe(refused);
  });

  it("keeps the next title being typed when the one before fails", async () => {
    let refuse: () => void = () => undefined;
    const answer = new Promise<Response>((resolve) => {
      refuse = () => {
        resolve(problem(500, "Internal Server Error", ""));
      };
    });
    const day = createFakeDay([], (request) => (isCreate(request) ? answer : undefined));
    const { user } = await renderDay(day);

    await user.type(box(), "Read");
    await user.press(add());
    await user.type(box(), "Stretch");
    await act(() => {
      refuse();
    });

    expect(await screen.findByText("Could not add “Read”. Please try again.")).toBeOnTheScreen();
    expect(box()).toHaveDisplayValue("Stretch");
  });

  it("offline, lists several at once and sends them once back online", async () => {
    const day = createFakeDay([]);
    const { sent, user } = await renderDay(day);
    await act(() => {
      onlineManager.setOnline(false);
    });

    await user.type(box(), "Read", { submitEditing: true });
    await user.type(box(), "Stretch", { submitEditing: true });

    expect(await screen.findByRole("checkbox", { name: "Read" })).toBeOnTheScreen();
    expect(screen.getByRole("checkbox", { name: "Stretch" })).toBeOnTheScreen();
    expect(sent.some(isCreate)).toBe(false);

    await act(() => {
      onlineManager.setOnline(true);
    });

    await waitFor(() => {
      expect([...day.saved.values()].map(({ title }) => title)).toEqual(["Read", "Stretch"]);
    });
  });
});
