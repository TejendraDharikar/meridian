import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AppStack } from "@/components/app-stack";
import { createAppServices } from "@/lib/app-services";
import { followAppFocus, followDeviceConnection } from "@/lib/connection";
import { createQueryClient } from "@/lib/query-client";
import { followReducedMotion } from "@/lib/reduced-motion";
import { ServicesProvider } from "@/lib/services";

/**
 * Loads the stored session, reminder settings and Money's lock once, then shows the screens it allows. The query cache is saved on
 * the phone and restored here, so screens open without a connection (ADR 0028).
 */
export default function RootLayout() {
  const [queryClient] = useState(() => {
    followDeviceConnection();
    followAppFocus();
    followReducedMotion();
    return createQueryClient();
  });
  const [services] = useState(() => createAppServices(queryClient));
  const { session, reminders, moneyLock } = services;
  const [hasLoaded, setHasLoaded] = useState(false);

  useEffect(() => {
    void Promise.allSettled([session.load(), reminders.load(), moneyLock.load()]).then(() => {
      setHasLoaded(true);
    });
  }, [session, reminders, moneyLock]);

  // Brief: three small reads from the phone. Showing login first would flash it for signed-in people.
  if (!hasLoaded) return null;

  return (
    <SafeAreaProvider>
      <PersistQueryClientProvider
        client={queryClient}
        persistOptions={services.savedData.persistOptions}
        onSuccess={services.savedData.afterRestore}
      >
        <ServicesProvider services={services}>
          <AppStack />
          <StatusBar style="auto" />
        </ServicesProvider>
      </PersistQueryClientProvider>
    </SafeAreaProvider>
  );
}
