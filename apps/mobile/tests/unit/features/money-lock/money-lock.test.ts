import {
  createMoneyLock,
  hideScreenWhileUnlocked,
  RELOCK_AFTER_MS,
} from "@/features/money-lock/money-lock";
import { createDeviceRecord, MONEY_LOCK_KEY } from "@/lib/device-record";
import { createFakeDeviceStorage } from "@tests/support/device-storage";
import { createFakeDeviceLock } from "@tests/support/fake-device-lock";

const NOW = Date.UTC(2027, 0, 1);

/** A phone that can be "restarted" by starting the lock again on the same storage. */
function createPhone() {
  const { storage } = createFakeDeviceStorage();
  const deviceLock = createFakeDeviceLock();
  const start = async () => {
    const moneyLock = createMoneyLock(createDeviceRecord(storage, MONEY_LOCK_KEY), deviceLock);
    await moneyLock.load();
    return moneyLock;
  };
  return { deviceLock, start };
}

let now = NOW;

beforeEach(() => {
  now = NOW;
  jest.spyOn(Date, "now").mockImplementation(() => now);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("Money lock", () => {
  it("is off until turned on, and then starts locked", async () => {
    const phone = createPhone();
    const moneyLock = await phone.start();
    expect(moneyLock.state()).toBe("off");

    await moneyLock.setOn(true);
    expect(moneyLock.state()).toBe("unlocked");

    expect((await phone.start()).state()).toBe("locked");
  });

  it.each(["refused", "noScreenLock"] as const)(
    "changes nothing when the phone answers %s",
    async (answer) => {
      const phone = createPhone();
      phone.deviceLock.answer = answer;
      const moneyLock = await phone.start();

      expect(await moneyLock.setOn(true)).toBe(answer);

      expect(moneyLock.state()).toBe("off");
      expect((await phone.start()).state()).toBe("off");
    },
  );

  it("needs the owner to unlock it or turn it off", async () => {
    const phone = createPhone();
    await (await phone.start()).setOn(true);
    const moneyLock = await phone.start();

    phone.deviceLock.answer = "refused";
    await moneyLock.unlock();
    await moneyLock.setOn(false);
    expect(moneyLock.state()).toBe("locked");

    phone.deviceLock.answer = "confirmed";
    await moneyLock.setOn(false);
    expect(moneyLock.state()).toBe("off");
    expect((await phone.start()).state()).toBe("off");
  });

  it.each([
    ["stays unlocked after a short absence", RELOCK_AFTER_MS - 1, "unlocked"],
    ["locks after a longer one", RELOCK_AFTER_MS, "locked"],
    ["locks when the clock was set back meanwhile", -1, "locked"],
  ])("%s", async (_name, awayMs, state) => {
    const moneyLock = await createPhone().start();
    await moneyLock.setOn(true);

    moneyLock.noteAway();
    now += awayMs;
    moneyLock.noteReturn();

    expect(moneyLock.state()).toBe(state);
  });

  it("stays off however long the app was away", async () => {
    const moneyLock = await createPhone().start();

    moneyLock.noteAway();
    now += RELOCK_AFTER_MS;
    moneyLock.noteReturn();

    expect(moneyLock.state()).toBe("off");
  });

  it("does not count slowly typing a PIN as being away", async () => {
    const phone = createPhone();
    await (await phone.start()).setOn(true);
    const moneyLock = await phone.start();

    // Android shows the PIN question outside the app.
    moneyLock.noteAway();
    now += RELOCK_AFTER_MS;
    await moneyLock.unlock();
    moneyLock.noteReturn();

    expect(moneyLock.state()).toBe("unlocked");
  });

  it("asks one question at a time", async () => {
    const phone = createPhone();
    await (await phone.start()).setOn(true);
    const moneyLock = await phone.start();
    phone.deviceLock.reasons.length = 0;

    await Promise.all([moneyLock.unlock(), moneyLock.unlock()]);

    expect(phone.deviceLock.reasons).toEqual(["Unlock Money"]);
  });
});

describe("the list of recent apps", () => {
  it("hides the app only while the lock is on and open", async () => {
    const phone = createPhone();
    const moneyLock = await phone.start();
    const setScreenPrivate = jest.fn().mockResolvedValue(undefined);
    hideScreenWhileUnlocked(moneyLock, setScreenPrivate);

    await moneyLock.setOn(true);
    await moneyLock.unlock();
    expect(setScreenPrivate.mock.calls).toEqual([[true]]);

    moneyLock.noteAway();
    now += RELOCK_AFTER_MS;
    moneyLock.noteReturn();
    expect(setScreenPrivate.mock.calls).toEqual([[true], [false]]);

    await moneyLock.unlock();
    await moneyLock.forget();
    expect(setScreenPrivate.mock.calls).toEqual([[true], [false], [true], [false]]);
  });

  it("leaves the lock working when Android refuses", async () => {
    const moneyLock = await createPhone().start();
    hideScreenWhileUnlocked(moneyLock, () => Promise.reject(new Error("No activity")));

    await moneyLock.setOn(true);

    expect(moneyLock.state()).toBe("unlocked");
  });
});
