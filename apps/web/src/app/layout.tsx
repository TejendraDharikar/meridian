import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Instrument_Sans } from "next/font/google";
import type { ReactNode } from "react";
import { RegisterServiceWorker } from "@/components/register-service-worker";
import { ThemeSync } from "@/components/theme-sync";
import { parseServerEnv } from "@/config/server-env";
import { DARK_SCHEME_QUERY, THEME_BACKGROUND_COLORS, THEME_BOOT_SCRIPT } from "@/lib/theme";
import { Providers } from "./providers";
import "./globals.css";

const displayFont = Bricolage_Grotesque({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-bricolage-grotesque",
});

const bodyFont = Instrument_Sans({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-instrument-sans",
});

const { SITE_URL } = parseServerEnv(process.env);

export const metadata: Metadata = {
  ...(SITE_URL ? { metadataBase: new URL(SITE_URL) } : {}),
  title: "Meridian",
  description: "Track your days, money, plans, projects and metrics in one place.",
  // The name under the icon when the app is added to an iPhone's home screen.
  appleWebApp: { title: "Meridian", statusBarStyle: "default" },
};

/**
 * Colours the installed app's status bar to match the page. It follows the system setting, which
 * is the default theme preference; a theme picked in settings is not reflected here.
 */
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: THEME_BACKGROUND_COLORS.light },
    { media: DARK_SCHEME_QUERY, color: THEME_BACKGROUND_COLORS.dark },
  ],
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    // The boot script sets data-theme before React hydrates, so the attribute differs on purpose.
    <html
      lang="en"
      className={`${displayFont.variable} ${bodyFont.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body className="bg-background font-sans text-ink antialiased">
        <ThemeSync />
        <RegisterServiceWorker />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
