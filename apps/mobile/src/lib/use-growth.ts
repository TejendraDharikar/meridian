import { useEffect, useState } from "react";
import { Animated, Easing } from "react-native";
import { useReducedMotion } from "./reduced-motion";

const GROW_MS = 900;

/** Runs from 0 to 1 when the chart appears and whenever its values change. */
export function useGrowth(signature: string): Animated.Value {
  const isMotionReduced = useReducedMotion();
  const [growth] = useState(() => new Animated.Value(isMotionReduced ? 1 : 0));
  useEffect(() => {
    if (isMotionReduced) {
      growth.setValue(1);
      return;
    }
    growth.setValue(0);
    const animation = Animated.timing(growth, {
      toValue: 1,
      duration: GROW_MS,
      easing: Easing.out((t) => Easing.cubic(t)),
      useNativeDriver: true,
    });
    animation.start();
    return () => {
      animation.stop();
    };
  }, [growth, signature, isMotionReduced]);
  return growth;
}
