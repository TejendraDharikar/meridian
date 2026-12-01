"use client";

import { SegmentedChoice } from "@/components/ui/segmented-choice";
import { THEME_PREFERENCES, type ThemePreference } from "@/lib/theme";
import { useThemePreference } from "@/lib/use-theme-preference";

const LABELS: Record<ThemePreference, string> = {
  system: "System",
  light: "Light",
  dark: "Dark",
};

const THEME_OPTIONS = THEME_PREFERENCES.map((value) => ({ value, label: LABELS[value] }));

/** Light, dark, or follow the device. Saved in this browser and applied at once. */
export function ThemeSettings() {
  const [preference, setPreference] = useThemePreference();

  return (
    <div className="flex flex-col gap-3">
      <SegmentedChoice
        legend="Theme"
        name="theme"
        options={THEME_OPTIONS}
        value={preference}
        onChange={setPreference}
        width="fill"
      />
      <p className="text-sm text-ink/75">
        Saved on this device. System follows your device setting.
      </p>
    </div>
  );
}
