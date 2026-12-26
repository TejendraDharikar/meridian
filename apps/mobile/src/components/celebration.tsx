import { useEffect, useState } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import { useReducedMotion } from "@/lib/reduced-motion";
import { useColors } from "@/lib/theme";

const PIECE_COUNT = 18;
const FULL_TURN = 2 * Math.PI;
const MIN_DISTANCE = 60;
const DISTANCE_STEP = 18;
const DISTANCE_STEPS = 4;
const BURST_MS = 1100;

/** Where a piece flies: spread evenly around a circle, at a few different distances. */
function pieceTarget(index: number): { x: number; y: number } {
  const angle = (index / PIECE_COUNT) * FULL_TURN;
  const distance = MIN_DISTANCE + (index % DISTANCE_STEPS) * DISTANCE_STEP;
  return { x: Math.cos(angle) * distance, y: Math.sin(angle) * distance };
}

/**
 * A short burst of confetti from the middle of its parent. Decorative: say what happened in text
 * next to it. Shows nothing for reduced motion.
 */
export function Celebration() {
  const colors = useColors();
  const isMotionReduced = useReducedMotion();
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (isMotionReduced) return;
    const burst = Animated.timing(progress, {
      toValue: 1,
      duration: BURST_MS,
      easing: Easing.out((t) => Easing.cubic(t)),
      useNativeDriver: true,
    });
    burst.start();
    return () => {
      burst.stop();
    };
  }, [progress, isMotionReduced]);

  if (isMotionReduced) return null;
  const pieceColors = [colors.highlight, colors.chartPrimary, colors.chartSecondary];
  return (
    <View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      style={styles.origin}
    >
      {Array.from({ length: PIECE_COUNT }, (_, index) => {
        const { x, y } = pieceTarget(index);
        const moveTo = (distance: number) =>
          progress.interpolate({ inputRange: [0, 1], outputRange: [0, distance] });
        return (
          <Animated.View
            key={index}
            style={[
              styles.piece,
              {
                backgroundColor: pieceColors[index % pieceColors.length],
                opacity: progress.interpolate({ inputRange: [0, 0.6, 1], outputRange: [1, 1, 0] }),
                transform: [
                  { translateX: moveTo(x) },
                  { translateY: moveTo(y) },
                  {
                    rotate: progress.interpolate({
                      inputRange: [0, 1],
                      outputRange: ["0deg", "400deg"],
                    }),
                  },
                ],
              },
            ]}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  origin: { position: "absolute", top: "50%", left: "50%", zIndex: 1 },
  piece: { position: "absolute", width: 6, height: 10, borderRadius: 2 },
});
