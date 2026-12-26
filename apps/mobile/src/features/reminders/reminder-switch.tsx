import type { ReactNode } from "react";
import { Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { Card } from "@/components/card";
import { SPACING, useColors } from "@/lib/theme";

interface ReminderSwitchProps {
  name: string;
  about: string;
  isOn: boolean;
  onChange: (isOn: boolean) => void;
  /** Settings that matter only while it is on. */
  children?: ReactNode;
}

/** One kind of reminder, turned on or off. */
export function ReminderSwitch({
  name,
  about,
  isOn,
  onChange,
  children,
}: Readonly<ReminderSwitchProps>) {
  const colors = useColors();
  return (
    <Card>
      {/* The whole row turns it on or off; the switch only shows which it is. */}
      <Pressable
        accessibilityRole="switch"
        accessibilityLabel={name}
        accessibilityHint={about}
        accessibilityState={{ checked: isOn }}
        onPress={() => {
          onChange(!isOn);
        }}
        style={styles.row}
      >
        <View style={styles.text}>
          <Text style={[styles.name, { color: colors.ink }]}>{name}</Text>
          <Text style={{ color: colors.inkMuted }}>{about}</Text>
        </View>
        <View pointerEvents="none" importantForAccessibility="no-hide-descendants">
          <Switch
            value={isOn}
            trackColor={{ false: colors.border, true: colors.accent }}
            thumbColor={colors.switchKnob}
          />
        </View>
      </Pressable>
      {isOn ? children : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: SPACING.md },
  text: { flex: 1, gap: SPACING.xs },
  name: { fontSize: 17, fontWeight: "700" },
});
