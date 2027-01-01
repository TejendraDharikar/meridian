import { StyleSheet, Text, View } from "react-native";
import { TextButton } from "@/components/text-button";
import { SPACING, useColors } from "@/lib/theme";
import { NoScreenLockNotice } from "./no-screen-lock-notice";
import { useIsMoneyLocked, useMoneyLockActions } from "./use-money-lock";

/** Says that a screen leaves out amounts, and offers to show them. Nothing while unlocked. */
export function LockedAmountsNote() {
  const colors = useColors();
  const isLocked = useIsMoneyLocked();
  const { unlock, hasNoScreenLock } = useMoneyLockActions();
  if (!isLocked) return null;
  return (
    <>
      <View style={styles.row}>
        <Text style={[styles.text, { color: colors.inkMuted }]}>Money is locked and left out.</Text>
        <TextButton
          label="Unlock"
          accessibilityLabel="Unlock Money"
          onPress={() => void unlock()}
        />
      </View>
      {hasNoScreenLock ? <NoScreenLockNotice /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: SPACING.sm },
  text: { flex: 1 },
});
