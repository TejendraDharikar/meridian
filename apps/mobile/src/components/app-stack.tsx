import { Stack } from "expo-router";
import { useSyncExternalStore } from "react";
import { useServices } from "@/lib/services";

/**
 * The screens, guarded by the session: signing in or out changes the session, and the guards
 * switch screens without any navigation call.
 */
export function AppStack() {
  const { session } = useServices();
  const isSignedIn = useSyncExternalStore(session.subscribe, () => session.current() !== undefined);

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={isSignedIn}>
        <Stack.Screen name="(app)/index" />
      </Stack.Protected>
      <Stack.Protected guard={!isSignedIn}>
        <Stack.Screen name="login" />
        <Stack.Screen name="register" />
        <Stack.Screen name="forgot-password" />
      </Stack.Protected>
    </Stack>
  );
}
