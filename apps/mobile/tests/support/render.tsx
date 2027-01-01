import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { render } from "@testing-library/react-native";
import type { ReactElement, ReactNode } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { createMoneyLock } from "@/features/money-lock/money-lock";
import { registerOfflineWrites } from "@/features/offline/register-offline-writes";
import { noteLogging } from "@/features/reminders/note-logging";
import { createReminders } from "@/features/reminders/reminders";
import { createApiClient } from "@/lib/api-client";
import {
  CLOSED_REVIEW_KEY,
  createDeviceRecord,
  MONEY_LOCK_KEY,
  REMINDERS_KEY,
  WORKOUT_DRAFT_KEY,
} from "@/lib/device-record";
import { createSavedData } from "@/lib/saved-data";
import { ServicesProvider } from "@/lib/services";
import { createSessionKeeper, type Session } from "@/lib/session";
import { createFakeDeviceStorage, type FakeDeviceStorage } from "./device-storage";
import { TEST_WEB_URL } from "./env";
import { createFakeAlarms } from "./fake-alarms";
import { createFakeDeviceLock } from "./fake-device-lock";
import { createFakeExportFiles } from "./fake-export-files";
import { createFakeFetch, type SentRequest } from "./fake-fetch";
import { createFakeSecureStorage } from "./session";

// Lets safe-area views lay out without a real device.
const TEST_SAFE_AREA = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

const TEST_CONTRACT_HASH = "test-contract";

interface TestAppOptions {
  /** The API's answer to each request. */
  answer: (request: SentRequest) => Response | Promise<Response>;
  /** Signed in with this session; signed out when left out. */
  session?: Session;
  /**
   * Saves the cache to this storage and restores it first, as the app does. Pass the storage of an
   * earlier render to "restart" the app on its saved data. Left out, nothing is saved.
   */
  deviceStorage?: FakeDeviceStorage;
  /** The phone's alarms; pass those of an earlier render to keep what it set. */
  alarms?: ReturnType<typeof createFakeAlarms>;
  /** Takes the files the app saves or shares. */
  exportFiles?: ReturnType<typeof createFakeExportFiles>;
  /** Starts with Money locked. */
  isMoneyLocked?: boolean;
  /** The phone's fingerprint or screen lock. */
  deviceLock?: ReturnType<typeof createFakeDeviceLock>;
  /** The contract hash the saved data is versioned by. */
  contractHash?: string;
}

/**
 * The app's providers around a fake network and fake secure storage. `Providers` wraps a screen,
 * or a test router's root layout.
 */
export async function createTestApp({
  answer,
  session,
  deviceStorage: givenStorage,
  alarms: givenAlarms,
  exportFiles: files = createFakeExportFiles(),
  isMoneyLocked = false,
  deviceLock = createFakeDeviceLock(),
  contractHash = TEST_CONTRACT_HASH,
}: TestAppOptions) {
  // No garbage collection: its 5-minute timers would keep Jest running after the tests.
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      // As in the app (lib/query-client.ts): offline, a change fails at once unless it is queued.
      mutations: { networkMode: "always", gcTime: Infinity },
    },
  });
  const keeper = createSessionKeeper(createFakeSecureStorage().storage);
  if (session) await keeper.save(session);
  const deviceStorage = givenStorage ?? createFakeDeviceStorage();
  const workoutDraft = createDeviceRecord(deviceStorage.storage, WORKOUT_DRAFT_KEY);
  const closedReview = createDeviceRecord(deviceStorage.storage, CLOSED_REVIEW_KEY);
  const alarms = givenAlarms ?? createFakeAlarms();
  const reminders = createReminders(
    createDeviceRecord(deviceStorage.storage, REMINDERS_KEY),
    alarms,
  );
  await reminders.load();
  const moneyLockRecord = createDeviceRecord(deviceStorage.storage, MONEY_LOCK_KEY);
  if (isMoneyLocked) await moneyLockRecord.write({ isOn: true });
  const moneyLock = createMoneyLock(moneyLockRecord, deviceLock);
  await moneyLock.load();
  const savedData = createSavedData(queryClient, deviceStorage.storage, contractHash, () =>
    Promise.all([
      workoutDraft.write(null),
      closedReview.write(null),
      reminders.forget(),
      files.exportFiles.forget(),
      moneyLock.forget(),
    ]),
  );
  const { fetch, sent } = createFakeFetch(answer);
  const api = createApiClient({
    webUrl: TEST_WEB_URL,
    session: keeper,
    onSignedOut: jest.fn(),
    fetch,
  });
  registerOfflineWrites(api, queryClient);
  noteLogging(queryClient, reminders);
  function Providers({ children }: Readonly<{ children: ReactNode }>) {
    const screens = (
      <ServicesProvider
        services={{
          api,
          session: keeper,
          savedData,
          workoutDraft,
          closedReview,
          reminders,
          exportFiles: files.exportFiles,
          moneyLock,
        }}
      >
        {children}
      </ServicesProvider>
    );
    return (
      <SafeAreaProvider initialMetrics={TEST_SAFE_AREA}>
        {givenStorage ? (
          <PersistQueryClientProvider
            client={queryClient}
            persistOptions={savedData.persistOptions}
            onSuccess={savedData.afterRestore}
          >
            {screens}
          </PersistQueryClientProvider>
        ) : (
          <QueryClientProvider client={queryClient}>{screens}</QueryClientProvider>
        )}
      </SafeAreaProvider>
    );
  }
  return {
    Providers,
    sent,
    session: keeper,
    queryClient,
    savedData,
    workoutDraft,
    closedReview,
    reminders,
    alarms,
    moneyLock,
    deviceLock,
    deviceStorage,
  };
}

/** Renders a screen with the app's providers, a fake network and fake secure storage. */
export async function renderScreen(ui: ReactElement, options: TestAppOptions) {
  const { Providers, ...app } = await createTestApp(options);
  await render(<Providers>{ui}</Providers>);
  return app;
}
