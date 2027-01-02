import * as ScreenCapture from "expo-screen-capture";
import { setScreenPrivate } from "@/lib/screen-privacy";

jest.mock("expo-screen-capture", () => ({
  preventScreenCaptureAsync: jest.fn(),
  allowScreenCaptureAsync: jest.fn(),
}));

it("turns Android's secure screen on and off", async () => {
  await setScreenPrivate(true);
  expect(ScreenCapture.preventScreenCaptureAsync).toHaveBeenCalledTimes(1);
  expect(ScreenCapture.allowScreenCaptureAsync).not.toHaveBeenCalled();

  await setScreenPrivate(false);
  expect(ScreenCapture.allowScreenCaptureAsync).toHaveBeenCalledTimes(1);
});
