import { screen, userEvent, waitFor } from "@testing-library/react-native";
import { Alert, Linking } from "react-native";
import { SettingsScreen } from "@/features/settings/settings-screen";
import { problem, USER } from "@tests/support/api-data";
import { TEST_WEB_URL } from "@tests/support/env";
import { createFakeDeviceStorage } from "@tests/support/device-storage";
import { createFakeAccount, EMAIL_CODE, PASSWORD, TAKEN_EMAIL } from "@tests/support/fake-account";
import { readFields, type SentRequest } from "@tests/support/fake-fetch";
import { renderScreen } from "@tests/support/render";
import { makeSession } from "@tests/support/session";
import { RETRY_WAIT_MS, waitInAct } from "@tests/support/wait";

const NEW_PASSWORD = "a much longer password";

const isWrite = ({ method }: SentRequest) => method !== "GET";

async function openSettings(override?: Parameters<typeof createFakeAccount>[1]) {
  const deviceStorage = createFakeDeviceStorage();
  const app = await renderScreen(<SettingsScreen />, {
    session: makeSession(),
    deviceStorage,
    answer: createFakeAccount(makeSession("second"), override).answer,
  });
  await screen.findByLabelText(`Name, ${USER.displayName}`);
  return { ...app, deviceStorage };
}

async function open(setting: string) {
  const user = userEvent.setup();
  await user.press(screen.getByRole("button", { name: `Change ${setting}` }));
  return user;
}

/** Fills in email change step 1 and sends it. */
async function askForCode(newEmail: string, password = PASSWORD) {
  const user = await open("email");
  await user.type(screen.getByLabelText("New email"), newEmail);
  await user.type(screen.getByLabelText("Current password"), password);
  await user.press(screen.getByRole("button", { name: "Send code" }));
  return user;
}

afterEach(() => {
  jest.restoreAllMocks();
});

describe("name", () => {
  it("saves a new name", async () => {
    const { sent } = await openSettings();
    const user = await open("name");

    await user.clear(screen.getByLabelText("Your name"));
    await user.type(screen.getByLabelText("Your name"), "  Sita Rai ");
    await user.press(screen.getByRole("button", { name: "Save name" }));

    expect(await screen.findByText("Name saved.")).toBeOnTheScreen();
    expect(screen.getByLabelText("Name, Sita Rai")).toBeOnTheScreen();
    expect(readFields(sent.find(isWrite)?.body ?? "")).toEqual({ displayName: "Sita Rai" });
  });

  it("asks for a name before sending", async () => {
    const { sent } = await openSettings();
    const user = await open("name");

    await user.clear(screen.getByLabelText("Your name"));
    await user.press(screen.getByRole("button", { name: "Save name" }));

    expect(screen.getByText("Enter your name")).toBeOnTheScreen();
    expect(sent.some(isWrite)).toBe(false);
  });

  it("keeps what was typed when the server cannot be reached", async () => {
    await openSettings((request) =>
      isWrite(request) ? Promise.reject(new TypeError("Network request failed")) : undefined,
    );
    const user = await open("name");

    await user.type(screen.getByLabelText("Your name"), " Rai");
    await user.press(screen.getByRole("button", { name: "Save name" }));

    expect(await screen.findByText(/^Could not reach Meridian/)).toBeOnTheScreen();
    expect(screen.getByLabelText("Your name")).toHaveDisplayValue("Sita Rai");
  });
});

describe("currency", () => {
  it("finds a currency and saves it", async () => {
    const { sent } = await openSettings();
    const user = await open("currency");
    expect(screen.getByRole("button", { name: "Use NPR" })).toBeDisabled();

    await user.type(screen.getByLabelText("Search currencies"), "yen");
    await user.press(screen.getByRole("radio", { name: "JPY · Japanese Yen" }));
    await user.press(screen.getByRole("button", { name: "Use JPY" }));

    expect(await screen.findByText("Currency saved.")).toBeOnTheScreen();
    expect(screen.getByLabelText("Currency, JPY")).toBeOnTheScreen();
    expect(readFields(sent.find(isWrite)?.body ?? "")).toEqual({ currency: "JPY" });
  });

  it("says when nothing is found", async () => {
    await openSettings();
    const user = await open("currency");

    await user.type(screen.getByLabelText("Search currencies"), "galleon");

    expect(screen.getByText("No currency like that.")).toBeOnTheScreen();
  });
});

describe("password", () => {
  async function changePassword(currentPassword: string, newPassword = NEW_PASSWORD) {
    const user = await open("password");
    await user.type(screen.getByLabelText("Current password"), currentPassword);
    await user.type(screen.getByLabelText("New password"), newPassword);
    await user.press(screen.getByRole("button", { name: "Save password" }));
  }

  it("keeps this phone logged in with the new session, in secure storage only", async () => {
    const { session, deviceStorage } = await openSettings();

    await changePassword(PASSWORD);

    expect(await screen.findByText(/^Password changed/)).toBeOnTheScreen();
    expect(session.current()?.accessToken).toBe("access-second");
    // Long enough for the cache to be saved on the phone.
    await waitInAct(RETRY_WAIT_MS);
    const saved = JSON.stringify([...deviceStorage.items]);
    expect(saved).toContain(USER.email);
    expect(saved).not.toMatch(/access-second|refresh-second/);
    expect(saved).not.toContain(PASSWORD);
    expect(saved).not.toContain(NEW_PASSWORD);
  });

  it("points at a wrong current password and stays logged in", async () => {
    const { session } = await openSettings();

    await changePassword("not my password");

    expect(await screen.findByText("That password is incorrect.")).toBeOnTheScreen();
    expect(session.current()?.accessToken).toBe("access-first");
  });

  it("asks for a long enough password before sending", async () => {
    const { sent } = await openSettings();

    await changePassword(PASSWORD, "short");

    expect(screen.getByText("Use at least 12 characters")).toBeOnTheScreen();
    expect(sent.some(isWrite)).toBe(false);
  });

  it("says to wait after too many attempts", async () => {
    await openSettings((request) =>
      isWrite(request)
        ? problem(429, "Too Many Requests", "Too many attempts. Try again in 5 minutes.")
        : undefined,
    );

    await changePassword(PASSWORD);

    expect(await screen.findByText(/Try again in 5 minutes/)).toBeOnTheScreen();
  });
});

describe("email", () => {
  it("changes once the code from the new address is right", async () => {
    await openSettings();
    const user = await askForCode("rai@example.com");

    expect(await screen.findByText(/6-digit code to rai@example.com/)).toBeOnTheScreen();
    await user.type(screen.getByLabelText("Code"), "999999");
    await user.press(screen.getByRole("button", { name: "Confirm email" }));
    expect(await screen.findByText(/^That code is incorrect/)).toBeOnTheScreen();
    await user.clear(screen.getByLabelText("Code"));
    await user.type(screen.getByLabelText("Code"), EMAIL_CODE);
    await user.press(screen.getByRole("button", { name: "Confirm email" }));

    expect(await screen.findByText("Email changed to rai@example.com.")).toBeOnTheScreen();
    expect(screen.getByLabelText("Email, rai@example.com")).toBeOnTheScreen();
  });

  it("says when another account uses the address", async () => {
    await openSettings();

    await askForCode(TAKEN_EMAIL);

    expect(await screen.findByText("Another account already uses this email.")).toBeOnTheScreen();
    expect(screen.getByLabelText("New email")).toHaveDisplayValue(TAKEN_EMAIL);
  });

  it("points at a wrong password", async () => {
    await openSettings();

    await askForCode("rai@example.com", "not my password");

    expect(await screen.findByText("That password is incorrect.")).toBeOnTheScreen();
  });
});

describe("delete account", () => {
  async function deleteWith(password: string) {
    const user = userEvent.setup();
    await user.press(screen.getByRole("button", { name: "Delete account" }));
    await user.type(screen.getByLabelText("Your password"), password);
    await user.press(screen.getByRole("button", { name: "Delete my account" }));
  }

  it("deletes the account, ends the session and forgets what the phone saved", async () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
    const { session, savedData } = await openSettings();
    const forget = jest.spyOn(savedData, "forget");

    await deleteWith(PASSWORD);

    await waitFor(() => {
      expect(alert).toHaveBeenCalledWith("Your account has been deleted");
    });
    expect(session.current()).toBeUndefined();
    expect(forget).toHaveBeenCalledTimes(1);
  });

  it("deletes nothing on a wrong password", async () => {
    const { session, savedData } = await openSettings();
    const forget = jest.spyOn(savedData, "forget");

    await deleteWith("not my password");

    expect(await screen.findByText("That password is incorrect.")).toBeOnTheScreen();
    expect(session.current()).toBeDefined();
    expect(forget).not.toHaveBeenCalled();
  });

  it("closes again without asking the server", async () => {
    const { sent } = await openSettings();
    const user = userEvent.setup();

    await user.press(screen.getByRole("button", { name: "Delete account" }));
    await user.press(screen.getByRole("button", { name: "Keep my account" }));

    expect(screen.queryByLabelText("Your password")).not.toBeOnTheScreen();
    expect(sent.some(isWrite)).toBe(false);
  });
});

describe("privacy policy", () => {
  it("opens on the website", async () => {
    const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue();
    await openSettings();

    await userEvent.setup().press(screen.getByRole("link", { name: "Privacy policy" }));

    expect(openURL).toHaveBeenCalledWith(`${TEST_WEB_URL}/privacy`);
  });
});
