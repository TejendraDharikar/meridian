import { createContext, use, type ReactNode } from "react";
import type { MoneyLock } from "@/features/money-lock/money-lock";
import type { Reminders } from "@/features/reminders/reminders";
import type { ApiClient } from "./api-client";
import type { DeviceRecord } from "./device-record";
import type { ExportFiles } from "./export-files";
import type { SavedData } from "./saved-data";
import type { SessionKeeper } from "./session";

export interface Services {
  api: ApiClient;
  session: SessionKeeper;
  savedData: SavedData;
  workoutDraft: DeviceRecord;
  closedReview: DeviceRecord;
  reminders: Reminders;
  exportFiles: ExportFiles;
  moneyLock: MoneyLock;
}

const ServicesContext = createContext<Services | undefined>(undefined);

/** Gives screens the API client, session and data saved on the phone, so tests can pass fakes. */
export function ServicesProvider({
  services,
  children,
}: Readonly<{ services: Services; children: ReactNode }>) {
  return <ServicesContext value={services}>{children}</ServicesContext>;
}

export function useServices(): Services {
  const services = use(ServicesContext);
  if (!services) throw new Error("useServices must be used inside ServicesProvider");
  return services;
}
