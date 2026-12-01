import type { Metadata } from "next";
import { MetricsScreen } from "@/features/metrics/components/metrics-screen";

export const metadata: Metadata = { title: "Metrics · Meridian" };

export default function MetricsPage() {
  return <MetricsScreen />;
}
