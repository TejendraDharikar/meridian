import { onlineManager } from "@tanstack/react-query";
import { act, fireEvent, screen, userEvent, waitFor } from "@testing-library/react-native";
import { Alert, type AlertButton } from "react-native";
import { MoneyScreen } from "@/features/money/money-screen";
import { todayInTimeZone } from "@/lib/dates";
import { makeCategory, makeTransaction, problem, USER } from "@tests/support/api-data";
import type { SentRequest } from "@tests/support/fake-fetch";
import { createFakeMoney } from "@tests/support/fake-money";
import { renderScreen } from "@tests/support/render";
import { makeSession } from "@tests/support/session";
import { waitForListUpdates } from "@tests/support/wait";

const TODAY = todayInTimeZone(USER.timeZone);
const FOOD = makeCategory({ name: "Food", kind: "EXPENSE" });

/** Intl puts a no-break space after a currency code; tests write a plain one. */
const money = (text: string) => text.replaceAll(" ", " ");
const MOMO_ROW = money("Food, expense, NPR 450.00, momo");
const TAXI_ROW = money("Uncategorised, expense, NPR 300.00");

const isWrite = (request: SentRequest) => request.method === "POST" || request.method === "DELETE";

function momo() {
  return makeTransaction({ date: TODAY, categoryId: FOOD.id, note: "momo", amountMinor: 45_000 });
}

async function renderMoney(fake: ReturnType<typeof createFakeMoney>) {
  const app = await renderScreen(<MoneyScreen />, { session: makeSession(), answer: fake.answer });
  await screen.findByLabelText(MOMO_ROW);
  return app;
}

async function setOnline(isOnline: boolean) {
  await act(() => {
    onlineManager.setOnline(isOnline);
  });
}

async function addExpense(amount: string) {
  const user = userEvent.setup();
  await user.press(screen.getByRole("button", { name: "Add transaction" }));
  await user.type(screen.getByLabelText("Amount (NPR)"), amount);
  await user.press(screen.getByRole("button", { name: "Add" }));
}

/** Long-presses a row and confirms the delete. */
async function deleteRow(label: string) {
  jest.spyOn(Alert, "alert").mockImplementationOnce((_title, _message, buttons) => {
    buttons?.find((button: AlertButton) => button.text === "Delete")?.onPress?.();
  });
  await fireEvent(screen.getByLabelText(label), "longPress");
}

afterEach(async () => {
  jest.restoreAllMocks();
  await waitForListUpdates();
  onlineManager.setOnline(true);
});

describe("Money offline", () => {
  it("keeps adds and deletes on the phone, then sends them in order once back online", async () => {
    const fake = createFakeMoney({ categories: [FOOD], transactions: [momo()] });
    const { sent } = await renderMoney(fake);
    await setOnline(false);

    await addExpense("300");
    await deleteRow(MOMO_ROW);

    await waitFor(() => {
      expect(screen.queryByLabelText(MOMO_ROW)).not.toBeOnTheScreen();
    });
    expect(screen.queryByLabelText("Amount (NPR)")).not.toBeOnTheScreen();
    expect(screen.getByLabelText(TAXI_ROW)).toBeOnTheScreen();
    expect(screen.getByText(/^2 changes waiting to send/)).toBeOnTheScreen();
    expect(sent.filter(isWrite)).toEqual([]);

    await setOnline(true);

    await waitFor(() => {
      expect(screen.queryByText(/waiting to send|Sending/)).not.toBeOnTheScreen();
    });
    expect(sent.filter(isWrite).map((request) => request.method)).toEqual(["POST", "DELETE"]);
    expect([...fake.saved.values()].map((transaction) => transaction.amountMinor)).toEqual([
      30_000,
    ]);
    expect(await screen.findByLabelText(money("Spent NPR 300.00"))).toBeOnTheScreen();
  });

  it("counts a delete made offline as done when the server no longer has it", async () => {
    const transaction = momo();
    const fake = createFakeMoney({ categories: [FOOD], transactions: [transaction] });
    await renderMoney(fake);
    await setOnline(false);
    await deleteRow(MOMO_ROW);
    await waitFor(() => {
      expect(screen.queryByLabelText(MOMO_ROW)).not.toBeOnTheScreen();
    });
    // Deleted on another device meanwhile.
    fake.saved.delete(transaction.id);

    await setOnline(true);

    await waitFor(() => {
      expect(screen.queryByText(/waiting to send|Sending/)).not.toBeOnTheScreen();
    });
    expect(screen.queryByRole("alert")).not.toBeOnTheScreen();
    expect(screen.queryByLabelText(MOMO_ROW)).not.toBeOnTheScreen();
  });

  it("says when the server refuses an add made offline, and drops it from the list", async () => {
    const fake = createFakeMoney({ categories: [FOOD], transactions: [momo()] }, (request) =>
      request.method === "POST"
        ? problem(422, "Unprocessable Content", "That category was deleted on another device.")
        : undefined,
    );
    await renderMoney(fake);
    await setOnline(false);
    await addExpense("300");

    await setOnline(true);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "A change you made offline couldn't be saved:",
    );
    expect(
      screen.getByText("Money: That category was deleted on another device."),
    ).toBeOnTheScreen();
    expect(screen.queryByLabelText(TAXI_ROW)).not.toBeOnTheScreen();
  });
});
