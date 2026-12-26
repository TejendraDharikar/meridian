import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { MAIN_SCREENS, MORE_SCREENS } from "@/components/screens";

const GLOBALS_CSS = path.resolve(import.meta.dirname, "../../../src/app/globals.css");
/** WCAG AA for normal text. */
const MIN_CONTRAST = 4.5;
/** The menu highlight and icon tiles: the area's colour at 14% over the surface. */
const TINT = 0.14;

type Rgb = readonly [number, number, number];

/** Every value of a token in globals.css: light first, then dark. */
function tokenValues(name: string): Rgb[] {
  const css = readFileSync(GLOBALS_CSS, "utf8");
  return [...css.matchAll(new RegExp(`--color-${name}:\\s*#([0-9a-f]{6})`, "gi"))].map((match) => {
    const value = Number.parseInt(match[1] ?? "", 16);
    return [value >> 16, (value >> 8) & 255, value & 255];
  });
}

function luminance(color: Rgb): number {
  const [red, green, blue] = color.map((channel) => {
    const share = channel / 255;
    return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * (red ?? 0) + 0.7152 * (green ?? 0) + 0.0722 * (blue ?? 0);
}

function contrast(first: Rgb, second: Rgb): number {
  const [darker = 0, lighter = 0] = [luminance(first), luminance(second)].sort((a, b) => a - b);
  return (lighter + 0.05) / (darker + 0.05);
}

function tint(color: Rgb, under: Rgb): Rgb {
  const mix = (index: 0 | 1 | 2) => color[index] * TINT + under[index] * (1 - TINT);
  return [mix(0), mix(1), mix(2)];
}

describe("area colours", () => {
  const surfaces = tokenValues("surface");
  const backgrounds = tokenValues("background");
  const areas = [...MAIN_SCREENS, ...MORE_SCREENS].map((screen) => screen.area);

  it.each(areas)("%s is readable as text in both themes", (area) => {
    const colors = tokenValues(`area-${area}`);
    expect(colors).toHaveLength(2);
    colors.forEach((color, theme) => {
      const surface = surfaces[theme];
      const background = backgrounds[theme];
      if (!surface || !background) throw new Error("globals.css is missing a theme");
      for (const behind of [surface, background, tint(color, surface)]) {
        expect(contrast(color, behind)).toBeGreaterThanOrEqual(MIN_CONTRAST);
      }
    });
  });
});
