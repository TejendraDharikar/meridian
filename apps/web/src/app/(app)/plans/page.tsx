import type { Metadata } from "next";
import { PlansScreen } from "@/features/plans/components/plans-screen";

export const metadata: Metadata = { title: "Plans · Meridian" };

export default function PlansPage() {
  return <PlansScreen />;
}
