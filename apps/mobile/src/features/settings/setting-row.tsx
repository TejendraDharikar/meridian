import { useState, type ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { TextButton } from "@/components/text-button";
import { SPACING, useColors } from "@/lib/theme";

export interface SettingFormProps {
  /** Closes the form and says what changed, e.g. "Name saved.". */
  onDone: (message: string) => void;
  onCancel: () => void;
}

interface SettingRowProps {
  label: string;
  value: string;
  /** Read out in place of the value, for one that is only dots. */
  spokenValue?: string;
  renderForm: (props: SettingFormProps) => ReactNode;
}

/** One setting with a Change button that opens its form below, then confirms the change. */
export function SettingRow({
  label,
  value,
  spokenValue = value,
  renderForm,
}: Readonly<SettingRowProps>) {
  const colors = useColors();
  const [isEditing, setIsEditing] = useState(false);
  const [message, setMessage] = useState<string>();
  const close = () => {
    setIsEditing(false);
  };

  return (
    <View style={styles.setting}>
      <View style={styles.row}>
        <View accessible accessibilityLabel={`${label}, ${spokenValue}`} style={styles.text}>
          <Text style={{ color: colors.inkMuted }}>{label}</Text>
          <Text style={[styles.value, { color: colors.ink }]}>{value}</Text>
        </View>
        {isEditing ? null : (
          <TextButton
            label="Change"
            accessibilityLabel={`Change ${label.toLowerCase()}`}
            onPress={() => {
              setMessage(undefined);
              setIsEditing(true);
            }}
          />
        )}
      </View>
      {isEditing
        ? renderForm({
            onDone: (done) => {
              close();
              setMessage(done);
            },
            onCancel: close,
          })
        : null}
      {message ? (
        <Text accessibilityLiveRegion="polite" style={[styles.message, { color: colors.accent }]}>
          {message}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  setting: { gap: SPACING.sm },
  row: { flexDirection: "row", alignItems: "center", gap: SPACING.sm },
  text: { flex: 1 },
  value: { fontSize: 16, fontWeight: "600" },
  message: { fontSize: 15, fontWeight: "600" },
});
