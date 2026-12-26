import { StyleSheet, Text, View } from "react-native";
import { Button } from "@/components/button";
import { useIsOffline } from "@/lib/connection";
import { SPACING, useColors } from "@/lib/theme";
import { useRefusedSaves, useWaitingSaveCount } from "./use-waiting-saves";

function changes(count: number): string {
  return count === 1 ? "1 change" : `${count} changes`;
}

/** How many of Today's, Money's and Gym's changes are still on their way to the server (ADR 0028). */
function WaitingSavesStatus() {
  const colors = useColors();
  const count = useWaitingSaveCount();
  const isOffline = useIsOffline();
  if (count === 0) return null;
  return (
    <Text accessibilityLiveRegion="polite" style={[styles.status, { color: colors.inkMuted }]}>
      {isOffline
        ? `${changes(count)} waiting to send. They'll go when you're back online.`
        : `Sending ${changes(count)}…`}
    </Text>
  );
}

/** Changes made offline that the server refused once they were sent, each until dismissed. */
function RefusedSavesAlert() {
  const colors = useColors();
  const { refused, dismiss } = useRefusedSaves();
  if (refused.length === 0) return null;
  return (
    // The role sits on the heading: a container with a role would hide its Dismiss buttons from
    // screen readers. The live region announces the reasons too.
    <View accessibilityLiveRegion="assertive" style={styles.refused}>
      <Text accessibilityRole="alert" style={{ color: colors.danger }}>
        {refused.length === 1
          ? "A change you made offline couldn't be saved:"
          : `${refused.length} changes you made offline couldn't be saved:`}
      </Text>
      {refused.map((save) => (
        <View key={save.mutationId} style={styles.refusedSave}>
          <Text style={{ color: colors.danger }}>
            {save.screen}: {save.reason}
          </Text>
          <Button
            label="Dismiss"
            variant="secondary"
            onPress={() => {
              dismiss(save.mutationId);
            }}
          />
        </View>
      ))}
    </View>
  );
}

/** Where Today's and Money's waiting changes stand, shown on both screens. */
export function WaitingSaves() {
  return (
    <>
      <WaitingSavesStatus />
      <RefusedSavesAlert />
    </>
  );
}

const styles = StyleSheet.create({
  status: { fontSize: 15, paddingVertical: SPACING.xs },
  refused: { gap: SPACING.sm, paddingVertical: SPACING.xs },
  refusedSave: { gap: SPACING.xs },
});
