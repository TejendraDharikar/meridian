import type { Metadata } from "next";
import { HomePage } from "@/features/home/components/home-page";
import { HOME_DESCRIPTION, HOME_TITLE } from "@/features/home/content";
import { SIGNED_IN_REDIRECT_SCRIPT } from "@/features/home/signed-in-redirect";
import { structuredData } from "@/features/home/structured-data";
import { parseServerEnv } from "@/config/server-env";

const { SITE_URL } = parseServerEnv(process.env);

export const metadata: Metadata = {
  title: HOME_TITLE,
  description: HOME_DESCRIPTION,
  ...(SITE_URL ? { alternates: { canonical: "/" } } : {}),
  openGraph: {
    title: HOME_TITLE,
    description: HOME_DESCRIPTION,
    siteName: "Meridian",
    type: "website",
    url: "/",
  },
  twitter: { card: "summary_large_image" },
};

export default function RootPage() {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: SIGNED_IN_REDIRECT_SCRIPT }} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: structuredData(SITE_URL) }}
      />
      <HomePage />
    </>
  );
}
