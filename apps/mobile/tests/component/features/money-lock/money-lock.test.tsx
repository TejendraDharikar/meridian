import { act, screen, userEvent } from "@testing-library/react-native";
import { Text } from "react-native";
import { InsightsScreen } from "@/features/insights/insights-screen";
import { MoneyGate } from "@/features/money-lock/money-gate";
import { SettingsScreen } from "@/features/settings/settings-screen";
import { USER } from "@tests/support/api-data";
import { createFakeAccount } from "@tests/support/fake-account";
import { createFakeDeviceLock } from "@tests/support/fake-device-lock";
import { json, type SentRequest } from "@tests/support/fake-fetch";
import { makeInsights, NOTHING } from "@tests/support/insights-data";
import { renderScreen } from "@tests/support/render";
import { renderAuthRoutes } from "@tests/support/router";
import { makeSession } from "@tests/support/session";

const NO_SCREEN_LOCK = /This phone has no screen lock/;

function Money() {
  return (
    <MoneyGate>
      <Text>Your amounts</Text>
    </MoneyGate>
  );
}

const openMoney = (options: {
  isMoneyLocked?: boolean;
  deviceLock?: ReturnType<typeof createFakeDeviceLock>;
}) =>
  renderAuthRoutes("/", { session: makeSession(), answer: () => json(USER), ...options }, Money);

describe("opening Money", () => {
  it("does not ask while the lock is off", async () => {
    const { deviceLock } = await openMoney({});

    expect(await screen.findByText("Your amounts")).toBeOnTheScreen();
    expect(deviceLock.reasons).toEqual([]);
  });

  it("asks at once while it is locked, and shows it when confirmed", async () => {
    const { deviceLock } = await openMoney({ isMoneyLocked: true });

    expect(await screen.findByText("Your amounts")).toBeOnTheScreen();
    expect(deviceLock.reasons).toEqual(["Unlock Money"]);
  });

  it("stays locked when refused, and can be tried again", async () => {
    const deviceLock = createFakeDeviceLock("refused");
    await openMoney({ isMoneyLocked: true, deviceLock });
    expect(await screen.findByText("Money is locked")).toBeOnTheScreen();
    expect(screen.queryByText("Your amounts")).not.toBeOnTheScreen();

    deviceLock.answer = "confirmed";
    await userEvent.setup().press(screen.getByRole("button", { name: "Unlock" }));

    expect(await screen.findByText("Your amounts")).toBeOnTheScreen();
  });

  it("says what to do when the phone lost its screen lock", async () => {
    await openMoney({ isMoneyLocked: true, deviceLock: createFakeDeviceLock("noScreenLock") });

    await userEvent.setup().press(await screen.findByRole("button", { name: "Unlock" }));

    expect(await screen.findByText(NO_SCREEN_LOCK)).toBeOnTheScreen();
  });
});

describe("the lock's setting", () => {
  const openSettings = (deviceLock = createFakeDeviceLock()) =>
    renderScreen(<SettingsScreen />, {
      session: makeSession(),
      answer: createFakeAccount(makeSession("second")).answer,
      deviceLock,
    });
  const findSwitch = () => screen.findByRole("switch", { name: "Lock Money" });

  it("turns the lock on and off, asking each time", async () => {
    const { deviceLock } = await openSettings();
    const user = userEvent.setup();
    expect(await findSwitch()).not.toBeChecked();

    await user.press(await findSwitch());
    expect(await findSwitch()).toBeChecked();
    await user.press(await findSwitch());

    expect(await findSwitch()).not.toBeChecked();
    expect(deviceLock.reasons).toEqual(["Lock Money on this phone", "Stop locking Money"]);
  });

  it("stays off on a phone without a screen lock, and says why", async () => {
    await openSettings(createFakeDeviceLock("noScreenLock"));

    await userEvent.setup().press(await findSwitch());

    expect(await screen.findByText(NO_SCREEN_LOCK)).toBeOnTheScreen();
    expect(await findSwitch()).not.toBeChecked();
  });

  it("is forgotten when someone logs out", async () => {
    const { savedData, moneyLock } = await openSettings();
    await userEvent.setup().press(await findSwitch());
    expect(moneyLock.state()).toBe("unlocked");

    await act(() => savedData.forget());

    expect(moneyLock.state()).toBe("off");
  });
});

describe("Insights while Money is locked", () => {
  const totals = { ...NOTHING, activitiesDone: 6, expenseMinor: 50_000 };
  const answer = ({ path }: SentRequest) =>
    json(path === "/v1/me" ? USER : makeInsights({ totals }));

  it("leaves out money until it is unlocked there", async () => {
    await renderScreen(<InsightsScreen />, {
      session: makeSession(),
      answer,
      isMoneyLocked: true,
    });
    expect(await screen.findByText("Activities done")).toBeOnTheScreen();
    expect(screen.queryByText("Spent")).not.toBeOnTheScreen();

    await userEvent.setup().press(screen.getByRole("button", { name: "Unlock Money" }));

    expect(await screen.findByText("Spent")).toBeOnTheScreen();
    expect(screen.queryByText(/Money is locked/)).not.toBeOnTheScreen();
  });
});
