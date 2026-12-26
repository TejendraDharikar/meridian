import { screen, userEvent, waitFor } from "@testing-library/react-native";
import { MoneyScreen } from "@/features/money/money-screen";
import { addDays, formatFullDate, todayInTimeZone } from "@/lib/dates";
import { answerAlerts } from "@tests/support/alerts";
import { makeCategory, makeTransaction, problem, USER } from "@tests/support/api-data";
import { answerDatePicker } from "@tests/support/date-picker";
import { readFields, type SentRequest } from "@tests/support/fake-fetch";
import { createFakeMoney } from "@tests/support/fake-money";
import { makeRule } from "@tests/support/fake-recurring";
import { pullToRefresh } from "@tests/support/refresh";
import { renderScreen } from "@tests/support/render";
import { makeSession } from "@tests/support/session";
import { waitForListUpdates } from "@tests/support/wait";

const TODAY = todayInTimeZone(USER.timeZone);
const RENT = makeCategory({ name: "Rent", kind: "EXPENSE" });
const SALARY = makeCategory({ name: "Salary", kind: "INCOME" });
const CATEGORIES = [RENT, SALARY];
const RULES_PATH = "/v1/recurring-transactions";
const APPLY_PATH = `${RULES_PATH}/apply-due`;

/** Intl puts a no-break space after a currency code; tests write a plain one. */
const money = (text: string) => text.replaceAll("NPR ", "NPR\u00a0");

const isRuleWrite = ({ method, path }: SentRequest) =>
  method !== "GET" && path.startsWith(RULES_PATH) && path !== APPLY_PATH;
const countApplies = (sent: readonly SentRequest[]) =>
  sent.filter(({ path }) => path === APPLY_PATH).length;

async function renderMoney(fake: ReturnType<typeof createFakeMoney>) {
  const app = await renderScreen(<MoneyScreen />, { session: makeSession(), answer: fake.answer });
  await screen.findByRole("button", { name: "Add transaction" });
  return app;
}

async function openRepeating(fake: ReturnType<typeof createFakeMoney>) {
  const app = await renderMoney(fake);
  await userEvent.setup().press(screen.getByRole("radio", { name: "Repeating" }));
  return app;
}

afterEach(async () => {
  jest.restoreAllMocks();
  await waitForListUpdates();
});

describe("repeating payments", () => {
  it("records what is due when Money opens, and tags it", async () => {
    const rule = makeRule({ categoryId: RENT.id });
    const due = makeTransaction({
      date: TODAY,
      categoryId: RENT.id,
      amountMinor: 2_500_000,
      recurringTransactionId: rule.id,
    });
    const { sent } = await renderMoney(
      createFakeMoney({ categories: CATEGORIES, rules: [rule], dueRepeats: [due] }),
    );

    expect(
      await screen.findByLabelText(money("Rent, expense, NPR 25,000.00, Repeats monthly")),
    ).toBeOnTheScreen();
    expect(countApplies(sent)).toBe(1);
  });

  it("stays quiet when recording what is due fails, and tries again on a refresh", async () => {
    const { sent } = await renderMoney(
      createFakeMoney({}, ({ path }) =>
        path === APPLY_PATH ? problem(500, "Server error", "Something broke.") : undefined,
      ),
    );
    await waitFor(() => {
      expect(countApplies(sent)).toBe(1);
    });

    await pullToRefresh("transactions");

    await waitFor(() => {
      expect(countApplies(sent)).toBe(2);
    });
    expect(screen.queryByRole("alert")).not.toBeOnTheScreen();
  });

  it("lists each with its amount, schedule and next date", async () => {
    await openRepeating(
      createFakeMoney({
        categories: CATEGORIES,
        rules: [
          makeRule({ categoryId: RENT.id, note: "Flat rent", nextDate: TODAY }),
          makeRule({
            type: "INCOME",
            categoryId: SALARY.id,
            amountMinor: 8_000_000,
            status: "PAUSED",
          }),
          makeRule({ status: "ENDED", nextDate: null }),
        ],
      }),
    );

    expect(
      await screen.findByLabelText(
        money("Flat rent, expense, NPR 25,000.00, Rent · Monthly on the 1st, Next: today"),
      ),
    ).toBeOnTheScreen();
    expect(
      screen.getByLabelText(money("Salary, income, NPR 80,000.00, Monthly on the 1st, Paused")),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText(/^Uncategorised expense, .* Ended$/)).toBeOnTheScreen();
    // An ended one has nothing left to pause.
    expect(screen.getAllByRole("button", { name: /^(Pause|Resume) / })).toHaveLength(2);
  });

  it("adds one, then records what is already due", async () => {
    const { sent } = await openRepeating(createFakeMoney({ categories: CATEGORIES }));
    const user = userEvent.setup();
    expect(await screen.findByText(/^Nothing repeats yet/)).toBeOnTheScreen();
    answerDatePicker({ year: 2026, month: 9, day: 5 });

    await user.press(screen.getByRole("button", { name: "Add repeating payment" }));
    await user.press(screen.getByRole("radio", { name: "Income" }));
    await user.type(screen.getByLabelText("Amount (NPR)"), "80,000");
    await user.press(screen.getByRole("radio", { name: "Salary" }));
    await user.press(screen.getByRole("button", { name: /^First date, / }));
    await user.press(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByLabelText(/^Salary, income, .*Monthly on the 5th/)).toBeOnTheScreen();
    expect(readFields(sent.find(isRuleWrite)?.body ?? "")).toEqual({
      type: "INCOME",
      amountMinor: 8_000_000,
      categoryId: SALARY.id,
      frequency: "MONTHLY",
      startDate: "2026-09-05",
    });
    // Once when Money opened, and once for the new one, which starts in the past.
    await waitFor(() => {
      expect(countApplies(sent)).toBe(2);
    });
  });

  it("refuses an end before the start and an empty amount, and can drop the end", async () => {
    const { sent } = await openRepeating(createFakeMoney({}));
    const user = userEvent.setup();
    const yesterday = addDays(TODAY, -1);
    const [year = 0, month = 0, day = 0] = yesterday.split("-").map(Number);
    answerDatePicker({ year, month, day });

    await user.press(screen.getByRole("button", { name: "Add repeating payment" }));
    await user.press(screen.getByRole("button", { name: "Last date (optional), Keeps repeating" }));
    await user.press(screen.getByRole("button", { name: "Save" }));

    expect(screen.getByText("Enter an amount above 0 with up to 2 decimals")).toBeOnTheScreen();
    expect(sent.some(isRuleWrite)).toBe(false);

    await user.type(screen.getByLabelText("Amount (NPR)"), "100");
    await user.press(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByText("The end can't be before the start")).toBeOnTheScreen();
    expect(
      screen.getByRole("button", { name: `Last date (optional), ${formatFullDate(yesterday)}` }),
    ).toBeOnTheScreen();
    expect(sent.some(isRuleWrite)).toBe(false);

    await user.press(screen.getByRole("button", { name: "Remove the last date" }));
    await user.press(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => {
      expect(sent.some(isRuleWrite)).toBe(true);
    });
  });

  it("changes one from its next repeat on, but not its schedule", async () => {
    const rule = makeRule({ categoryId: RENT.id, note: "Flat rent", endDate: "2027-12-31" });
    const { sent } = await openRepeating(
      createFakeMoney({ categories: CATEGORIES, rules: [rule] }),
    );
    const user = userEvent.setup();

    await user.press(await screen.findByRole("button", { name: "Edit Flat rent" }));
    expect(screen.getByText(/^Monthly on the 1st, since 1 Sept? 2026\./)).toBeOnTheScreen();
    expect(screen.queryByRole("radio", { name: "Every week" })).not.toBeOnTheScreen();
    await user.clear(screen.getByLabelText("Amount (NPR)"));
    await user.type(screen.getByLabelText("Amount (NPR)"), "26000");
    await user.clear(screen.getByLabelText("Note (optional)"));
    await user.press(screen.getByRole("button", { name: "Remove the last date" }));
    await user.press(screen.getByRole("button", { name: "Save" }));

    expect(
      await screen.findByLabelText(money("Rent, expense, NPR 26,000.00"), { exact: false }),
    ).toBeOnTheScreen();
    expect(readFields(sent.find(isRuleWrite)?.body ?? "")).toEqual({
      type: "EXPENSE",
      amountMinor: 2_600_000,
      categoryId: RENT.id,
      note: null,
      endDate: null,
    });
  });

  it("pauses and resumes one", async () => {
    await openRepeating(createFakeMoney({ rules: [makeRule({ note: "Gym" })] }));
    const user = userEvent.setup();

    await user.press(await screen.findByRole("button", { name: "Pause Gym" }));
    expect(await screen.findByLabelText(/^Gym, .* Paused$/)).toBeOnTheScreen();

    await user.press(screen.getByRole("button", { name: "Resume Gym" }));
    expect(await screen.findByLabelText(/^Gym, .* Next: /)).toBeOnTheScreen();
  });

  it("deletes one after asking, and keeps it with the reason when that fails", async () => {
    let isRefusing = true;
    const fake = createFakeMoney({ rules: [makeRule({ note: "Gym" })] }, (request) =>
      isRuleWrite(request) && isRefusing
        ? problem(500, "Internal Server Error", "Something went wrong on our side.")
        : undefined,
    );
    await openRepeating(fake);
    const user = userEvent.setup();
    const alert = answerAlerts("Delete", "Delete");

    await user.press(await screen.findByRole("button", { name: "Delete Gym" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong on our side.");
    expect(alert).toHaveBeenCalledWith(
      "Stop repeating Gym?",
      "Transactions already recorded stay.",
      expect.anything(),
    );

    isRefusing = false;
    await user.press(screen.getByRole("button", { name: "Delete Gym" }));

    expect(await screen.findByText(/^Nothing repeats yet/)).toBeOnTheScreen();
    expect(fake.rules.size).toBe(0);
  });

  it("says when they cannot be loaded", async () => {
    await openRepeating(
      createFakeMoney({}, ({ path }) =>
        path === RULES_PATH ? problem(500, "Server error", "Something broke.") : undefined,
      ),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent("Something broke.");
    expect(screen.queryByText("Loading…")).not.toBeOnTheScreen();
  });
});
