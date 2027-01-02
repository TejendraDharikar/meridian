import AsyncStorage from "@react-native-async-storage/async-storage";
import type { QueryClient } from "@tanstack/react-query";
import Constants from "expo-constants";
import { z } from "zod";
import {
  createMoneyLock,
  hideScreenWhileUnlocked,
  lockMoneyWhenAway,
} from "@/features/money-lock/money-lock";
import { registerOfflineWrites } from "@/features/offline/register-offline-writes";
import { noteLogging } from "@/features/reminders/note-logging";
import { createReminders } from "@/features/reminders/reminders";
import { createPhoneAlarms } from "./alarms";
import { createApiClient } from "./api-client";
import { appConfig } from "./config";
import {
  CLOSED_REVIEW_KEY,
  createDeviceRecord,
  MONEY_LOCK_KEY,
  REMINDERS_KEY,
  WORKOUT_DRAFT_KEY,
} from "./device-record";
import { createDeviceLock } from "./device-lock";
import { createExportFiles } from "./export-files";
import { createSavedData } from "./saved-data";
import { setScreenPrivate } from "./screen-privacy";
import type { Services } from "./services";
import { createSessionKeeper } from "./session";

// Set by app.config.ts at build time.
const buildExtraSchema = z.object({ apiContractHash: z.string() });

/** The API contract's hash the app was built with, which versions the saved data. */
function apiContractHash(): string {
  const parsed = buildExtraSchema.safeParse(Constants.expoConfig?.extra);
  return parsed.success ? parsed.data.apiContractHash : "";
}

/**
 * The app's one API client, session and saved data. When the server ends the session, the cached
 * screens and their saved copy are dropped too, so the next person to sign in sees none of them.
 */
export function createAppServices(queryClient: QueryClient): Services {
  const session = createSessionKeeper();
  const workoutDraft = createDeviceRecord(AsyncStorage, WORKOUT_DRAFT_KEY);
  const closedReview = createDeviceRecord(AsyncStorage, CLOSED_REVIEW_KEY);
  const reminders = createReminders(
    createDeviceRecord(AsyncStorage, REMINDERS_KEY),
    createPhoneAlarms(),
  );
  const exportFiles = createExportFiles();
  const moneyLock = createMoneyLock(
    createDeviceRecord(AsyncStorage, MONEY_LOCK_KEY),
    createDeviceLock(),
  );
  lockMoneyWhenAway(moneyLock);
  hideScreenWhileUnlocked(moneyLock, setScreenPrivate);
  const savedData = createSavedData(queryClient, AsyncStorage, apiContractHash(), () =>
    Promise.all([
      workoutDraft.write(null),
      closedReview.write(null),
      reminders.forget(),
      exportFiles.forget(),
      moneyLock.forget(),
    ]),
  );
  const api = createApiClient({
    webUrl: appConfig.webUrl,
    session,
    onSignedOut: () => {
      void savedData.forget();
    },
  });
  // Before the saved data is restored, so waiting saves in it know how to send themselves.
  registerOfflineWrites(api, queryClient);
  noteLogging(queryClient, reminders);
  return { api, session, savedData, workoutDraft, closedReview, reminders, exportFiles, moneyLock };
}
