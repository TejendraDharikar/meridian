import { Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { SPACING, useColors } from "@/lib/theme";

interface SwitchRowProps {
  name: string;
  about: string;
  isOn: boolean;
  onChange: (isOn: boolean) => void;
}

/** A setting turned on or off. The whole row does it; the switch only shows which it is. */
export function SwitchRow({ name, about, isOn, onChange }: Readonly<SwitchRowProps>) {
  const colors = useColors();
  return (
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
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: SPACING.md },
  text: { flex: 1, gap: SPACING.xs },
  name: { fontSize: 17, fontWeight: "700" },
});
