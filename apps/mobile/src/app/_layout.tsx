import { QueryClientProvider } from "@tanstack/react-query";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState, useSyncExternalStore } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { createAppServices } from "@/lib/app-services";
import { createQueryClient } from "@/lib/query-client";
import { ServicesProvider } from "@/lib/services";

/**
 * Loads the stored session once, then shows the signed-in screens or the login screen. Signing in
 * or out changes the session, and the guards below switch screens without any navigation call.
 */
export default function RootLayout() {
  const [queryClient] = useState(createQueryClient);
  const [services] = useState(() => createAppServices(queryClient));
  const { session } = services;
  const [hasLoadedSession, setHasLoadedSession] = useState(false);
  const isSignedIn = useSyncExternalStore(session.subscribe, () => session.current() !== undefined);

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
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Protected guard={isSignedIn}>
              <Stack.Screen name="(app)/index" />
            </Stack.Protected>
            <Stack.Protected guard={!isSignedIn}>
              <Stack.Screen name="login" />
            </Stack.Protected>
          </Stack>
          <StatusBar style="auto" />
        </ServicesProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
