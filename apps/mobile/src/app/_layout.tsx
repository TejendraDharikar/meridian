import { QueryClientProvider } from "@tanstack/react-query";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AppStack } from "@/components/app-stack";
import { createAppServices } from "@/lib/app-services";
import { followAppFocus, followDeviceConnection } from "@/lib/connection";
import { createQueryClient } from "@/lib/query-client";
import { ServicesProvider } from "@/lib/services";

/** Loads the stored session once, then shows the screens it allows. */
export default function RootLayout() {
  const [queryClient] = useState(() => {
    followDeviceConnection();
    followAppFocus();
    return createQueryClient();
  });
  const [services] = useState(() => createAppServices(queryClient));
  const { session } = services;
  const [hasLoadedSession, setHasLoadedSession] = useState(false);

  useEffect(() => {
    void session
      .load()
      .catch(() => undefined)
      .finally(() => {
        setHasLoadedSession(true);
      });
  }, [session]);

  // Brief: one secure storage read. Showing login first would flash it for signed-in people.
  if (!hasLoadedSession) return null;

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <ServicesProvider services={services}>
          <AppStack />
          <StatusBar style="auto" />
        </ServicesProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
