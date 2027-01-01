import { onlineManager } from "@tanstack/react-query";
import { act, fireEvent, screen, userEvent, waitFor } from "@testing-library/react-native";
import { MoneyScreen } from "@/features/money/money-screen";
import { addMonths, monthOf, todayInTimeZone } from "@/lib/dates";
import { makeCategory, makeTransaction, problem, USER } from "@tests/support/api-data";
import { answerAlerts } from "@tests/support/alerts";
import { answerDatePickerWith } from "@tests/support/date-picker";
import { fieldProblem } from "@tests/support/fake-account";
import { readFields, type SentRequest } from "@tests/support/fake-fetch";
import { createFakeMoney } from "@tests/support/fake-money";
import { renderScreen } from "@tests/support/render";
import { makeSession } from "@tests/support/session";
import { waitForListUpdates } from "@tests/support/wait";

const TODAY = todayInTimeZone(USER.timeZone);
const FOOD = makeCategory({ name: "Food", kind: "EXPENSE" });
const SALARY = makeCategory({ name: "Salary", kind: "INCOME" });

/** Intl puts a no-break space after a currency code; tests write a plain one. */
const money = (text: string) => text.replaceAll(" ", " ");
const MOMO_ROW = money("Food, expense, NPR 450.00, momo");

const isPatch = (request: SentRequest) => request.method === "PATCH";

function momo(date = TODAY) {
  return makeTransaction({ date, categoryId: FOOD.id, note: "momo", amountMinor: 45_000 });
}

async function renderMoney(fake: ReturnType<typeof createFakeMoney>) {
  const app = await renderScreen(<MoneyScreen />, { session: makeSession(), answer: fake.answer });
  await screen.findByLabelText(MOMO_ROW);
  return app;
}

async function openEdit() {
  answerAlerts("Edit");
  await fireEvent(screen.getByLabelText(MOMO_ROW), "longPress");
}

async function replaceText(label: string, value: string) {
  const user = userEvent.setup();
  await user.clear(screen.getByLabelText(label));
  if (value) await user.type(screen.getByLabelText(label), value);
}

afterEach(async () => {
  jest.restoreAllMocks();
  await waitForListUpdates();
  onlineManager.setOnline(true);
});

describe("editing a transaction", () => {
  it("opens the form filled in from a long press, and saves the changes", async () => {
    const fake = createFakeMoney({ categories: [FOOD, SALARY], transactions: [momo()] });
    const { sent } = await renderMoney(fake);

    await openEdit();

    expect(screen.getByLabelText("Amount (NPR)")).toHaveDisplayValue("450.00");
    expect(screen.getByLabelText("Note (optional)")).toHaveDisplayValue("momo");
    expect(screen.getByRole("radio", { name: "Expense", checked: true })).toBeOnTheScreen();
    expect(screen.getByRole("radio", { name: "Food", checked: true })).toBeOnTheScreen();

    await replaceText("Amount (NPR)", "500");
    await replaceText("Note (optional)", "momo and tea");
    await userEvent.setup().press(screen.getByRole("button", { name: "Save" }));

    expect(
      await screen.findByLabelText(money("Food, expense, NPR 500.00, momo and tea")),
    ).toBeOnTheScreen();
    expect(await screen.findByLabelText(money("Spent NPR 500.00"))).toBeOnTheScreen();
    await waitFor(() => {
      expect(screen.queryByLabelText("Amount (NPR)")).not.toBeOnTheScreen();
    });
    expect(readFields(sent.find(isPatch)?.body ?? "")).toEqual({
      type: "EXPENSE",
      amountMinor: 50_000,
      categoryId: FOOD.id,
      note: "momo and tea",
    });
  });

  it("removes the category and note when they are cleared", async () => {
    const { sent } = await renderMoney(
      createFakeMoney({ categories: [FOOD, SALARY], transactions: [momo()] }),
    );
    await openEdit();
    const user = userEvent.setup();

    await user.press(screen.getByRole("radio", { name: "None" }));
    await replaceText("Note (optional)", "");
    await user.press(screen.getByRole("button", { name: "Save" }));

    expect(
      await screen.findByLabelText(money("Uncategorised, expense, NPR 450.00")),
    ).toBeOnTheScreen();
    expect(readFields(sent.find(isPatch)?.body ?? "")).toMatchObject({
      categoryId: null,
      note: null,
    });
  });

  it("turns an expense into income, with an income category", async () => {
    const { sent } = await renderMoney(
      createFakeMoney({ categories: [FOOD, SALARY], transactions: [momo()] }),
    );
    await openEdit();
    const user = userEvent.setup();

    await user.press(screen.getByRole("radio", { name: "Income" }));
    expect(screen.getByRole("radio", { name: "None", checked: true })).toBeOnTheScreen();
    await user.press(screen.getByRole("radio", { name: "Salary" }));
    await user.press(screen.getByRole("button", { name: "Save" }));

    expect(
      await screen.findByLabelText(money("Salary, income, NPR 450.00, momo")),
    ).toBeOnTheScreen();
    expect(readFields(sent.find(isPatch)?.body ?? "")).toMatchObject({
      type: "INCOME",
      categoryId: SALARY.id,
    });
  });

  it("checks the amount before saving", async () => {
    const { sent } = await renderMoney(
      createFakeMoney({ categories: [FOOD], transactions: [momo()] }),
    );
    await openEdit();

    await replaceText("Amount (NPR)", "0");
    await userEvent.setup().press(screen.getByRole("button", { name: "Save" }));

    expect(screen.getByText("Enter an amount above 0 with up to 2 decimals")).toBeOnTheScreen();
    expect(sent.some(isPatch)).toBe(false);
  });

  it("keeps the form open with the server's reason when it refuses", async () => {
    await renderMoney(
      createFakeMoney({ categories: [FOOD], transactions: [momo()] }, (request) =>
        isPatch(request)
          ? problem(500, "Internal Server Error", "Something went wrong on our side.")
          : undefined,
      ),
    );
    await openEdit();

    await replaceText("Amount (NPR)", "500");
    await userEvent.setup().press(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong on our side.");
    expect(screen.getByLabelText("Amount (NPR)")).toHaveDisplayValue("500");
    expect(screen.getByLabelText(MOMO_ROW)).toBeOnTheScreen();
  });

  it("edits a transaction in another month", async () => {
    const lastMonth = addMonths(monthOf(TODAY), -1);
    const { sent } = await renderScreen(<MoneyScreen />, {
      session: makeSession(),
      answer: createFakeMoney({ categories: [FOOD], transactions: [momo(`${lastMonth}-15`)] })
        .answer,
    });
    await userEvent.setup().press(await screen.findByRole("button", { name: "Previous month" }));
    await screen.findByLabelText(MOMO_ROW);
    await openEdit();

    await replaceText("Amount (NPR)", "500");
    await userEvent.setup().press(screen.getByRole("button", { name: "Save" }));

    expect(
      await screen.findByLabelText(money("Food, expense, NPR 500.00, momo")),
    ).toBeOnTheScreen();
    expect(readFields(sent.find(isPatch)?.body ?? "")).not.toHaveProperty("date");
  });

  describe("changing the date", () => {
    const LAST_MONTH_DAY = `${addMonths(monthOf(TODAY), -1)}-15`;

    async function moveToLastMonth() {
      await openEdit();
      const user = userEvent.setup();
      answerDatePickerWith(LAST_MONTH_DAY);
      await user.press(screen.getByRole("button", { name: /^Date, / }));
      await user.press(screen.getByRole("button", { name: "Save" }));
      return user;
    }

    it("moves the transaction to the other month, with its totals", async () => {
      const fake = createFakeMoney({ categories: [FOOD], transactions: [momo()] });
      const { sent } = await renderMoney(fake);

      const user = await moveToLastMonth();

      await waitFor(() => {
        expect(screen.queryByLabelText(MOMO_ROW)).not.toBeOnTheScreen();
      });
      expect(readFields(sent.find(isPatch)?.body ?? "")).toMatchObject({ date: LAST_MONTH_DAY });
      await user.press(screen.getByRole("button", { name: "Previous month" }));
      expect(await screen.findByLabelText(MOMO_ROW)).toBeOnTheScreen();
      expect(await screen.findByLabelText(money("Spent NPR 450.00"))).toBeOnTheScreen();
    });

    it("offline, shows it in the other month at once", async () => {
      const fake = createFakeMoney({ categories: [FOOD], transactions: [momo()] });
      const { sent } = await renderMoney(fake);
      const user = userEvent.setup();
      // Last month is opened once while online, so the phone has it.
      await user.press(screen.getByRole("button", { name: "Previous month" }));
      await user.press(screen.getByRole("button", { name: "Next month" }));
      await screen.findByLabelText(MOMO_ROW);
      await act(() => {
        onlineManager.setOnline(false);
      });

      await moveToLastMonth();

      expect(screen.queryByLabelText(MOMO_ROW)).not.toBeOnTheScreen();
      await user.press(screen.getByRole("button", { name: "Previous month" }));
      expect(await screen.findByLabelText(MOMO_ROW)).toBeOnTheScreen();
      expect(sent.some(isPatch)).toBe(false);
    });

    it("shows the server's reason at the date", async () => {
      await renderMoney(
        createFakeMoney({ categories: [FOOD], transactions: [momo()] }, (request) =>
          isPatch(request) ? fieldProblem("date", "Choose another day.") : undefined,
        ),
      );

      await moveToLastMonth();

      expect(await screen.findByText("Choose another day.")).toBeOnTheScreen();
      expect(screen.getByLabelText(MOMO_ROW)).toBeOnTheScreen();
    });
  });

  it("offline, shows the change at once and saves it once back online", async () => {
    const fake = createFakeMoney({ categories: [FOOD], transactions: [momo()] });
    const { sent } = await renderMoney(fake);
    await act(() => {
      onlineManager.setOnline(false);
    });
    await openEdit();

    await replaceText("Amount (NPR)", "500");
    await userEvent.setup().press(screen.getByRole("button", { name: "Save" }));

    expect(
      await screen.findByLabelText(money("Food, expense, NPR 500.00, momo")),
    ).toBeOnTheScreen();
    expect(sent.some(isPatch)).toBe(false);

    await act(() => {
      onlineManager.setOnline(true);
    });

    await waitFor(() => {
      expect([...fake.saved.values()][0]?.amountMinor).toBe(50_000);
    });
  });
});
