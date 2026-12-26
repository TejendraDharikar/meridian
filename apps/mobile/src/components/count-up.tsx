import { useEffect, useRef, useState } from "react";
import { type StyleProp, Text, type TextStyle } from "react-native";
import { useReducedMotion } from "@/lib/reduced-motion";

const COUNT_UP_DURATION_MS = 700;

function easeOutCubic(progress: number): number {
  return 1 - (1 - progress) ** 3;
}

/** The value on the way to `target`; with reduced motion it is the target at once. */
function useCountUp(target: number): number {
  const isMotionReduced = useReducedMotion();
  const [value, setValue] = useState(0);
  const valueRef = useRef(0);

  useEffect(() => {
    if (isMotionReduced) {
      valueRef.current = target;
      return;
    }
    const start = valueRef.current;
    const startedAt = Date.now();
    let frame = requestAnimationFrame(function step() {
      const progress = Math.min((Date.now() - startedAt) / COUNT_UP_DURATION_MS, 1);
      valueRef.current = Math.round(start + (target - start) * easeOutCubic(progress));
      setValue(valueRef.current);
      if (progress < 1) frame = requestAnimationFrame(step);
    });
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [target, isMotionReduced]);

  return isMotionReduced ? target : value;
}

interface CountUpProps {
  /** A whole number; steps on the way are rounded. */
  value: number;
  format?: (value: number) => string;
  style?: StyleProp<TextStyle>;
}

/** A number that counts to its value. Screen readers get only the final one. */
export function CountUp({ value, format = String, style }: Readonly<CountUpProps>) {
  return (
    <Text accessibilityLabel={format(value)} style={style}>
      {format(useCountUp(value))}
    </Text>
  );
}
