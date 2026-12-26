import type { Metadata } from "next";
import { OfflineScreen } from "@/components/offline-screen";

export const metadata: Metadata = { title: "Offline · Meridian", robots: { index: false } };

export default function OfflinePage() {
  return <OfflineScreen />;
}
