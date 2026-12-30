import { Pressable, StyleSheet, Text, View } from "react-native";
import { MIN_TOUCH_SIZE, SPACING, useColors } from "@/lib/theme";
import { CATEGORY_COLORS, isSameColor } from "./category-colors";

const DOT_SIZE = 32;
const RING_WIDTH = 3;
const RING_GAP = 3;
const RING_SIZE = DOT_SIZE + 2 * (RING_WIDTH + RING_GAP);

interface ColorChoiceProps {
  value: string;
  onChange: (color: string) => void;
}

/**
 * Colours as dots, named for screen readers. A colour outside the set, from before it existed,
 * stays offered as "Current colour", so saving a new name never changes it silently.
 */
export function ColorChoice({ value, onChange }: Readonly<ColorChoiceProps>) {
  const colors = useColors();
  const isInSet = CATEGORY_COLORS.some((color) => isSameColor(color.value, value));
  const options = isInSet
    ? CATEGORY_COLORS
    : [{ value, name: "Current colour" }, ...CATEGORY_COLORS];

  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Colour" style={styles.group}>
      <Text style={[styles.label, { color: colors.ink }]}>Colour</Text>
      <View style={styles.dots}>
        {options.map(({ value: hex, name }) => {
          const isChosen = isSameColor(hex, value);
          return (
            <Pressable
              key={hex}
              accessibilityRole="radio"
              accessibilityState={{ checked: isChosen }}
              accessibilityLabel={name}
              onPress={() => {
                onChange(hex);
              }}
              style={styles.target}
            >
              <View style={[styles.ring, { borderColor: isChosen ? colors.ink : "transparent" }]}>
                <View style={[styles.dot, { backgroundColor: hex }]} />
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: SPACING.xs },
  label: { fontSize: 15, fontWeight: "600" },
  dots: { flexDirection: "row", flexWrap: "wrap", gap: SPACING.xs },
  target: {
    width: MIN_TOUCH_SIZE,
    height: MIN_TOUCH_SIZE,
    alignItems: "center",
    justifyContent: "center",
  },
  ring: {
    width: RING_SIZE,
    height: RING_SIZE,
    borderRadius: RING_SIZE / 2,
    borderWidth: RING_WIDTH,
    alignItems: "center",
    justifyContent: "center",
  },
  dot: { width: DOT_SIZE, height: DOT_SIZE, borderRadius: DOT_SIZE / 2 },
});
