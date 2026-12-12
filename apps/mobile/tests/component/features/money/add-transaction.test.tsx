import { act, screen, userEvent, waitFor } from "@testing-library/react-native";
import { MoneyScreen } from "@/features/money/money-screen";
import { formatMonth, monthOf, todayInTimeZone } from "@/lib/dates";
import { makeCategory, problem, USER } from "@tests/support/api-data";
import type { SentRequest } from "@tests/support/fake-fetch";
import { createFakeMoney, readFields } from "@tests/support/fake-money";
import { renderScreen } from "@tests/support/render";
import { makeSession } from "@tests/support/session";

const TODAY = todayInTimeZone(USER.timeZone);
const UUID_V7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
// Longer than VirtualizedList's 50 ms batching period.
const LIST_UPDATE_WAIT_MS = 100;

const FOOD = makeCategory({ name: "Food", kind: "EXPENSE" });
const SALARY = makeCategory({ name: "Salary", kind: "INCOME" });

/** Intl puts a no-break space after a currency code; tests write a plain one. */
const money = (text: string) => text.replaceAll(" ", " ");

const isCreate = (request: SentRequest) =>
  request.method === "POST" && request.path === "/v1/transactions";

async function renderMoney(fake: ReturnType<typeof createFakeMoney>) {
  const app = await renderScreen(<MoneyScreen />, { session: makeSession(), answer: fake.answer });
  await screen.findByText(formatMonth(monthOf(TODAY)));
  await screen.findByRole("button", { name: "Add transaction" });
  return app;
}

interface Entry {
  type?: "Expense" | "Income";
  amount?: string;
  category?: string;
  note?: string;
}

async function addTransaction({ type, amount, category, note }: Entry) {
  const user = userEvent.setup();
  if (!screen.queryByLabelText("Amount (NPR)")) {
    await user.press(screen.getByRole("button", { name: "Add transaction" }));
  }
  if (type) await user.press(screen.getByRole("radio", { name: type }));
  if (amount) await user.type(screen.getByLabelText("Amount (NPR)"), amount);
  if (category) await user.press(screen.getByRole("radio", { name: category }));
  if (note) await user.type(screen.getByLabelText("Note (optional)"), note);
  await user.press(screen.getByRole("button", { name: "Add" }));
}

describe("adding a transaction", () => {
  afterEach(async () => {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, LIST_UPDATE_WAIT_MS));
    });
  });

  it("records an expense for today with an ID made on the phone, then updates the totals", async () => {
    const fake = createFakeMoney({ categories: [FOOD, SALARY] });
    const { sent } = await renderMoney(fake);

    await addTransaction({ amount: "1,250.5", category: "Food", note: " momo " });

    expect(
      await screen.findByLabelText(money("Food, expense, NPR 1,250.50, momo")),
    ).toBeOnTheScreen();
    expect(await screen.findByLabelText(money("Spent NPR 1,250.50"))).toBeOnTheScreen();
    await waitFor(() => {
      expect(screen.queryByLabelText("Amount (NPR)")).not.toBeOnTheScreen();
    });
    const fields = readFields(sent.find(isCreate)?.body ?? "");
    expect(fields.id).toMatch(UUID_V7);
    expect(fields).toEqual({
      id: fields.id,
      type: "EXPENSE",
      amountMinor: 125_050,
      date: TODAY,
      categoryId: FOOD.id,
      note: "momo",
    });
  });

  it("offers only income categories for an income, and sends no empty fields", async () => {
    const { sent } = await renderMoney(createFakeMoney({ categories: [FOOD, SALARY] }));
    const user = userEvent.setup();

    await user.press(screen.getByRole("button", { name: "Add transaction" }));
    await user.press(screen.getByRole("radio", { name: "Income" }));

    expect(screen.getByRole("radio", { name: "Salary" })).toBeOnTheScreen();
    expect(screen.queryByRole("radio", { name: "Food" })).not.toBeOnTheScreen();
    expect(screen.getByRole("radio", { name: "None", checked: true })).toBeOnTheScreen();

    await addTransaction({ amount: "500" });

    expect(
      await screen.findByLabelText(money("Uncategorised, income, NPR 500.00")),
    ).toBeOnTheScreen();
    expect(Object.keys(readFields(sent.find(isCreate)?.body ?? "")).sort()).toEqual([
      "amountMinor",
      "date",
      "id",
      "type",
    ]);
  });

  it("clears the category when the type changes", async () => {
    await renderMoney(createFakeMoney({ categories: [FOOD, SALARY] }));
    const user = userEvent.setup();

    await user.press(screen.getByRole("button", { name: "Add transaction" }));
    await user.press(screen.getByRole("radio", { name: "Food" }));
    await user.press(screen.getByRole("radio", { name: "Income" }));
    await user.press(screen.getByRole("radio", { name: "Expense" }));

    expect(screen.getByRole("radio", { name: "Food", checked: false })).toBeOnTheScreen();
  });

  it.each(["0", "1.234", "abc", "-5"])(
    "refuses %s as an amount and sends nothing",
    async (amount) => {
      const { sent } = await renderMoney(createFakeMoney({}));

      await addTransaction({ amount });

      expect(screen.getByText("Enter an amount above 0 with up to 2 decimals")).toBeOnTheScreen();
      expect(sent.some(isCreate)).toBe(false);
    },
  );

  it("removes the new row and keeps the form when the server refuses it", async () => {
    await renderMoney(
      createFakeMoney({}, (request) =>
        isCreate(request)
          ? problem(500, "Internal Server Error", "Something went wrong on our side.")
          : undefined,
      ),
    );

    await addTransaction({ amount: "450" });

    expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong on our side.");
    expect(
      screen.queryByLabelText(money("Uncategorised, expense, NPR 450.00")),
    ).not.toBeOnTheScreen();
    expect(screen.getByLabelText("Amount (NPR)")).toHaveDisplayValue("450");
  });

  it("sends the same ID again after a dropped connection, so it is recorded once", async () => {
    const fake = createFakeMoney({});
    let dropNext = true;
    const { sent } = await renderScreen(<MoneyScreen />, {
      session: makeSession(),
      answer: (request) => {
        if (isCreate(request) && dropNext) {
          dropNext = false;
          // The save reached the server, but the answer was lost on the way back.
          void fake.answer(request);
          return Promise.reject(new TypeError("Network request failed"));
        }
        return fake.answer(request);
      },
    });
    await screen.findByRole("button", { name: "Add transaction" });

    await addTransaction({ amount: "450" });
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not reach Meridian. Check your connection and try again.",
    );
    await userEvent.setup().press(screen.getByRole("button", { name: "Add" }));

    await waitFor(() => {
      expect(screen.queryByLabelText("Amount (NPR)")).not.toBeOnTheScreen();
    });
    const ids = sent.filter(isCreate).map((request) => readFields(request.body).id);
    expect(ids).toHaveLength(2);
    expect(ids[0]).toBe(ids[1]);
    expect(fake.saved.size).toBe(1);
  });
});
