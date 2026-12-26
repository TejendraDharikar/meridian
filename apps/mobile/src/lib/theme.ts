import { useColorScheme } from "react-native";

// The website's colours (apps/web/src/app/globals.css), with the same contrast checks behind them.
const LIGHT = {
  ink: "#0d1b2a",
  inkMuted: "#4a5868",
  background: "#edf1f4",
  surface: "#ffffff",
  border: "#c9d2da",
  accent: "#0e7c86",
  onAccent: "#ffffff",
  danger: "#b42318",
  warning: "#7a3e00",
  chartPrimary: "#008c99",
  chartSecondary: "#e76f51",
  planUpcoming: "#3d5a80",
  planDone: "#8d99ae",
  switchKnob: "#ffffff",
  highlight: "#ffb627",
  onHighlight: "#0d1b2a",
};

const DARK: typeof LIGHT = {
  ink: "#e6edf3",
  inkMuted: "#a9b6c3",
  background: "#091017",
  surface: "#111b25",
  border: "#2a3947",
  accent: "#3dd6c6",
  onAccent: "#062a2e",
  danger: "#ff8a80",
  warning: "#ffc46b",
  chartPrimary: "#1aa596",
  chartSecondary: "#e46a43",
  planUpcoming: "#9dbbe0",
  planDone: "#8d99ae",
  switchKnob: "#ffffff",
  highlight: "#ffb627",
  onHighlight: "#0d1b2a",
};

export type Colors = typeof LIGHT;

/** The colours for the phone's light or dark setting. */
export function useColors(): Colors {
  return useColorScheme() === "dark" ? DARK : LIGHT;
}

export const SPACING = { xs: 4, sm: 8, md: 16, lg: 24 } as const;
export const RADIUS = 12;
/** Android's minimum touch target, in density-independent pixels. */
export const MIN_TOUCH_SIZE = 48;
