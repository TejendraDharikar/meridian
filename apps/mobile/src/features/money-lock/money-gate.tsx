import { useFocusEffect } from "expo-router";
import { type ReactNode, useCallback } from "react";
import { StyleSheet, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/button";
import { Heading } from "@/components/heading";
import { useServices } from "@/lib/services";
import { SPACING, useColors } from "@/lib/theme";
import { NoScreenLockNotice } from "./no-screen-lock-notice";
import { useIsMoneyLocked, useMoneyLockActions } from "./use-money-lock";

/** Asks at once when the tab opens; the button is for after the question was closed. */
function LockedMoney() {
  const colors = useColors();
  const { moneyLock } = useServices();
  const { unlock, hasNoScreenLock } = useMoneyLockActions();
  useFocusEffect(
    useCallback(() => {
      void moneyLock.unlock();
    }, [moneyLock]),
  );
  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      <Heading>Money is locked</Heading>
      <Text style={[styles.about, { color: colors.inkMuted }]}>
        Use your fingerprint or screen lock to see it.
      </Text>
      {hasNoScreenLock ? <NoScreenLockNotice /> : null}
      <Button label="Unlock" onPress={() => void unlock()} />
    </SafeAreaView>
  );
}

/** Shows the Money screen, or the way to unlock it. */
export function MoneyGate({ children }: Readonly<{ children: ReactNode }>) {
  return useIsMoneyLocked() ? <LockedMoney /> : children;
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: "center", padding: SPACING.lg, gap: SPACING.md },
  about: { fontSize: 16 },
});
