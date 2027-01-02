import * as ScreenCapture from "expo-screen-capture";

/**
 * Blanks the app in Android's list of recent apps, or shows it there again. Android has one switch
 * for that and for blocking screenshots, so turn it on only while there is something to hide.
 */
export type SetScreenPrivate = (isPrivate: boolean) => Promise<void>;

export const setScreenPrivate: SetScreenPrivate = (isPrivate) =>
  isPrivate ? ScreenCapture.preventScreenCaptureAsync() : ScreenCapture.allowScreenCaptureAsync();
