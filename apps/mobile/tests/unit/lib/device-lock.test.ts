import * as LocalAuthentication from "expo-local-authentication";
import { createDeviceLock } from "@/lib/device-lock";

jest.mock("expo-local-authentication", () => ({
  SecurityLevel: { NONE: 0, SECRET: 1 },
  getEnrolledLevelAsync: jest.fn(),
  authenticateAsync: jest.fn(),
}));

const mocked = jest.mocked(LocalAuthentication);

afterEach(() => {
  jest.clearAllMocks();
});

describe("createDeviceLock", () => {
  it("asks for the fingerprint, and lets a PIN stand in for it", async () => {
    mocked.getEnrolledLevelAsync.mockResolvedValue(LocalAuthentication.SecurityLevel.SECRET);
    mocked.authenticateAsync.mockResolvedValue({ success: true });

    expect(await createDeviceLock().confirm("Unlock Money")).toBe("confirmed");
    expect(mocked.authenticateAsync).toHaveBeenCalledWith({ promptMessage: "Unlock Money" });
  });

  it("says when it was refused", async () => {
    mocked.getEnrolledLevelAsync.mockResolvedValue(LocalAuthentication.SecurityLevel.SECRET);
    mocked.authenticateAsync.mockResolvedValue({ success: false, error: "user_cancel" });

    expect(await createDeviceLock().confirm("Unlock Money")).toBe("refused");
  });

  it("does not ask a phone without a screen lock", async () => {
    mocked.getEnrolledLevelAsync.mockResolvedValue(LocalAuthentication.SecurityLevel.NONE);

    expect(await createDeviceLock().confirm("Unlock Money")).toBe("noScreenLock");
    expect(mocked.authenticateAsync).not.toHaveBeenCalled();
  });
});
