import { Animated, StyleSheet, View } from "react-native";
import { useColors } from "@/lib/theme";
import { useGrowth } from "@/lib/use-growth";

const BAR_HEIGHT = 10;
const PERCENT = 100;

/**
 * How full something is, growing in from the left. `share` runs from 0 to 1 and stays at full
 * beyond that. It has no words of its own: the text around it says the same.
 */
export function ProgressBar({ share, color }: Readonly<{ share: number; color: string }>) {
  const colors = useColors();
  const filled = Math.min(Math.max(share, 0), 1) * PERCENT;
  const growth = useGrowth(String(filled));
  return (
    <View style={[styles.track, { backgroundColor: colors.border }]}>
      <Animated.View
        style={[
          styles.fill,
          { width: `${filled}%`, backgroundColor: color, transform: [{ scaleX: growth }] },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: BAR_HEIGHT, borderRadius: BAR_HEIGHT / 2, overflow: "hidden" },
  fill: { height: "100%", borderRadius: BAR_HEIGHT / 2, transformOrigin: "left" },
});
