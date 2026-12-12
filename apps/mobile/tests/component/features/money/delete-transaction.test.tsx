import { act, fireEvent, screen, userEvent, waitFor } from "@testing-library/react-native";
import { Alert, type AlertButton } from "react-native";
import { MoneyScreen } from "@/features/money/money-screen";
import { todayInTimeZone } from "@/lib/dates";
import { makeCategory, makeTransaction, problem, USER } from "@tests/support/api-data";
import type { SentRequest } from "@tests/support/fake-fetch";
import { createFakeMoney } from "@tests/support/fake-money";
import { renderScreen } from "@tests/support/render";
import { makeSession } from "@tests/support/session";

const TODAY = todayInTimeZone(USER.timeZone);
// Longer than VirtualizedList's 50 ms batching period.
const LIST_UPDATE_WAIT_MS = 100;
const FOOD = makeCategory({ name: "Food" });

/** Intl puts a no-break space after a currency code; tests write a plain one. */
const money = (text: string) => text.replaceAll(" ", " ");
const MOMO_ROW = money("Food, expense, NPR 450.00, momo");

const isDelete = (request: SentRequest) => request.method === "DELETE";

/** Answers the next confirm dialog by pressing the button with this text. */
function answerConfirm(buttonText: "Delete" | "Cancel") {
  return jest.spyOn(Alert, "alert").mockImplementation((_title, _message, buttons) => {
    const button = buttons?.find((each: AlertButton) => each.text === buttonText);
    button?.onPress?.();
  });
}

function momo() {
  return makeTransaction({ date: TODAY, categoryId: FOOD.id, note: "momo", amountMinor: 45_000 });
}

async function renderMoney(fake: ReturnType<typeof createFakeMoney>) {
  const app = await renderScreen(<MoneyScreen />, { session: makeSession(), answer: fake.answer });
  await screen.findByLabelText(MOMO_ROW);
  return app;
}

describe("deleting a transaction", () => {
  afterEach(async () => {
    jest.restoreAllMocks();
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, LIST_UPDATE_WAIT_MS));
    });
  });

  it("asks first on a long press, then deletes it and updates the totals", async () => {
    const transaction = momo();
    const fake = createFakeMoney({ categories: [FOOD], transactions: [transaction] });
    const { sent } = await renderMoney(fake);
    const alert = answerConfirm("Delete");

    await userEvent.setup().longPress(screen.getByLabelText(MOMO_ROW));

    expect(alert).toHaveBeenCalledWith(
      `Delete this −${money("NPR 450.00")} expense?`,
      "momo",
      expect.any(Array),
    );
    await waitFor(() => {
      expect(screen.queryByLabelText(MOMO_ROW)).not.toBeOnTheScreen();
    });
    expect(await screen.findByText("No transactions this month yet.")).toBeOnTheScreen();
    expect(sent.find(isDelete)?.path).toBe(`/v1/transactions/${transaction.id}`);
    expect(fake.saved.size).toBe(0);
  });

  it("keeps it when the person cancels", async () => {
    const { sent } = await renderMoney(
      createFakeMoney({ categories: [FOOD], transactions: [momo()] }),
    );
    answerConfirm("Cancel");

    await userEvent.setup().longPress(screen.getByLabelText(MOMO_ROW));

    expect(screen.getByLabelText(MOMO_ROW)).toBeOnTheScreen();
    expect(sent.some(isDelete)).toBe(false);
  });

  it("offers Delete to screen readers as an action", async () => {
    const { sent } = await renderMoney(
      createFakeMoney({ categories: [FOOD], transactions: [momo()] }),
    );
    answerConfirm("Delete");

    await fireEvent(screen.getByLabelText(MOMO_ROW), "accessibilityAction", {
      nativeEvent: { actionName: "delete" },
    });

    await waitFor(() => {
      expect(sent.some(isDelete)).toBe(true);
    });
  });

  it("puts it back and says why when the delete fails", async () => {
    await renderMoney(
      createFakeMoney({ categories: [FOOD], transactions: [momo()] }, (request) =>
        isDelete(request)
          ? problem(500, "Internal Server Error", "Something went wrong on our side.")
          : undefined,
      ),
    );
    answerConfirm("Delete");

    await userEvent.setup().longPress(screen.getByLabelText(MOMO_ROW));

    expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong on our side.");
    expect(screen.getByLabelText(MOMO_ROW)).toBeOnTheScreen();
  });

  it("treats a transaction already deleted elsewhere as deleted", async () => {
    const transaction = momo();
    const fake = createFakeMoney({ categories: [FOOD], transactions: [transaction] });
    const { sent } = await renderMoney(fake);
    // Deleted on another device after this list loaded; the server now answers 404.
    fake.saved.delete(transaction.id);
    answerConfirm("Delete");

    await userEvent.setup().longPress(screen.getByLabelText(MOMO_ROW));

    await waitFor(() => {
      expect(sent.some(isDelete)).toBe(true);
    });
    expect(await screen.findByText("No transactions this month yet.")).toBeOnTheScreen();
    expect(screen.queryByRole("alert")).not.toBeOnTheScreen();
  });
});
