// Shared test setup. Expo's preset already mocks the native modules (secure storage included).
import { timeoutManager } from "@tanstack/react-query";

// Finished offline saves stay in memory for a day (lib/offline-writes.ts). Their timers must not
// keep Jest running after the tests, so TanStack Query's timers never hold the process open.
timeoutManager.setTimeoutProvider({
  setTimeout: (callback, delay) => setTimeout(callback, delay).unref(),
  clearTimeout: (id) => {
    clearTimeout(id);
  },
  setInterval: (callback, delay) => setInterval(callback, delay).unref(),
  clearInterval: (id) => {
    clearInterval(id);
  },
});

// The date picker's Android side is native. Tests answer it with `answerDatePicker`.
jest.mock("@react-native-community/datetimepicker", () => ({
  DateTimePickerAndroid: { open: jest.fn() },
}));
