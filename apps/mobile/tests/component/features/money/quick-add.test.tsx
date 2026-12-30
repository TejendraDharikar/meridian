import { onlineManager } from "@tanstack/react-query";
import { act, screen, userEvent, waitFor } from "@testing-library/react-native";
import { MoneyScreen } from "@/features/money/money-screen";
import { addDays, formatFullDate, todayInTimeZone } from "@/lib/dates";
import { makeCategory, makeTransaction, USER } from "@tests/support/api-data";
import { answerDatePicker } from "@tests/support/date-picker";
import { readFields, type SentRequest } from "@tests/support/fake-fetch";
import { createFakeMoney } from "@tests/support/fake-money";
import { renderScreen } from "@tests/support/render";
import { makeSession } from "@tests/support/session";
import { waitForListUpdates } from "@tests/support/wait";

const TODAY = todayInTimeZone(USER.timeZone);
const YESTERDAY = addDays(TODAY, -1);
const FOOD = makeCategory({ name: "Food" });
const SALARY = makeCategory({ name: "Salary", kind: "INCOME" });
const GARDEN = makeCategory({ name: "Garden", kind: "ACTIVITY" });

const isCreate = (request: SentRequest) =>
  request.method === "POST" && request.path === "/v1/transactions";

async function openForm(earlier: ReturnType<typeof makeTransaction>[] = []) {
  const fake = createFakeMoney({ categories: [FOOD, SALARY, GARDEN], transactions: earlier });
  const app = await renderScreen(<MoneyScreen />, { session: makeSession(), answer: fake.answer });
  const user = userEvent.setup();
  await user.press(await screen.findByRole("button", { name: "Add transaction" }));
  return { ...app, user };
}

async function fillIn(user: ReturnType<typeof userEvent.setup>, line: string) {
  await user.type(screen.getByLabelText("Type it in one line"), line);
  await user.press(screen.getByRole("button", { name: "Fill in" }));
}

const dateButton = (date: string) =>
  screen.getByRole("button", { name: `Date, ${formatFullDate(date)}` });

afterEach(async () => {
  jest.restoreAllMocks();
  onlineManager.setOnline(true);
  await waitForListUpdates();
});

describe("quick add", () => {
  it("fills in the form from one line, and saves only when Add is pressed", async () => {
    const { user, sent } = await openForm();

    await fillIn(user, "spent 1,200 on food yesterday");

    expect(screen.getByText("Filled in below. Check it before adding.")).toBeOnTheScreen();
    expect(screen.getByLabelText("Amount (NPR)")).toHaveDisplayValue("1200");
    expect(screen.getByLabelText("Note (optional)")).toHaveDisplayValue("food");
    expect(screen.getByRole("radio", { name: "Food" })).toBeChecked();
    expect(dateButton(YESTERDAY)).toBeOnTheScreen();
    expect(sent.some(isCreate)).toBe(false);

    await user.press(screen.getByRole("button", { name: "Add" }));

    await waitFor(() => {
      expect(readFields(sent.find(isCreate)?.body ?? "")).toMatchObject({
        type: "EXPENSE",
        amountMinor: 120_000,
        date: YESTERDAY,
        categoryId: FOOD.id,
        note: "food",
      });
    });
  });

  it("gives a note the category it had last time", async () => {
    const { user } = await openForm([
      makeTransaction({ date: TODAY, note: "Momo", categoryId: FOOD.id }),
    ]);

    await fillIn(user, "450 momo");

    expect(screen.getByRole("radio", { name: "Food" })).toBeChecked();
  });

  it("names what the line left open", async () => {
    const { user } = await openForm();

    await fillIn(user, "momo");

    expect(
      screen.getByText("Filled in below, except the amount and category. Check it before adding."),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText("Amount (NPR)")).toHaveDisplayValue("");
    expect(dateButton(TODAY)).toBeOnTheScreen();
  });

  it("stays on today when the line names two days, and says to check the date", async () => {
    const { user } = await openForm();

    await fillIn(user, "450 food yesterday or 3 days ago");

    expect(screen.getByText(/except the date/)).toBeOnTheScreen();
    expect(dateButton(TODAY)).toBeOnTheScreen();
  });

  it("never picks an activity's category", async () => {
    const { user } = await openForm();

    await fillIn(user, "450 garden");

    expect(screen.getByText(/except the category/)).toBeOnTheScreen();
    expect(screen.getByRole("radio", { name: "None" })).toBeChecked();
  });

  it("does nothing for an empty line", async () => {
    const { user } = await openForm();

    await user.press(screen.getByRole("button", { name: "Fill in" }));

    expect(screen.queryByText(/^Filled in/)).not.toBeOnTheScreen();
  });

  it("works offline", async () => {
    const { user } = await openForm();
    await act(() => {
      onlineManager.setOnline(false);
    });

    await fillIn(user, "got 50000 salary");

    expect(screen.getByRole("radio", { name: "Income" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Salary" })).toBeChecked();
  });
});

describe("the date of a new transaction", () => {
  it("is today until another day is chosen", async () => {
    const { user, sent } = await openForm();
    expect(dateButton(TODAY)).toBeOnTheScreen();
    const [year = 0, month = 0, day = 0] = YESTERDAY.split("-").map(Number);
    answerDatePicker({ year, month, day });

    await user.press(dateButton(TODAY));
    await user.type(screen.getByLabelText("Amount (NPR)"), "450");
    await user.press(screen.getByRole("button", { name: "Add" }));

    await waitFor(() => {
      expect(readFields(sent.find(isCreate)?.body ?? "").date).toBe(YESTERDAY);
    });
  });
});
