import type { MetadataRoute } from "next";
import { HOME_PATH } from "@/features/auth/routes";
import { THEME_BACKGROUND_COLORS } from "@/lib/theme";

// A manifest has one colour, not one per theme; the root layout's theme-color meta covers dark.
const BACKGROUND_COLOR = THEME_BACKGROUND_COLORS.light;

/** Lets phones install Meridian as an app with its own icon, opening full screen (ADR 0025). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Meridian",
    short_name: "Meridian",
    description: "Track your days, money, plans, projects and metrics in one place.",
    start_url: HOME_PATH,
    scope: "/",
    display: "standalone",
    background_color: BACKGROUND_COLOR,
    theme_color: BACKGROUND_COLOR,
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      // A full square with the mark inside the circle Android crops these icons to.
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
