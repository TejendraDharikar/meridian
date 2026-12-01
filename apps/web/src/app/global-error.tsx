"use client";

import { ErrorScreen } from "@/components/error-screen";
import { THEME_BOOT_SCRIPT } from "@/lib/theme";
import "./globals.css";

/**
 * Last resort when the root layout itself fails. It replaces that layout, so it brings its own
 * document, styles and theme script; fonts fall back to the system ones.
 */
export default function GlobalError({ retry }: Readonly<{ error: unknown; retry: () => void }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <title>Something went wrong · Meridian</title>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body className="bg-background font-sans text-ink antialiased">
        <main className="mx-auto max-w-md px-4 py-12">
          <ErrorScreen retry={retry} />
        </main>
      </body>
    </html>
  );
}
