import type { Metadata } from "next";
import { MoreScreen } from "@/components/more-screen";

export const metadata: Metadata = { title: "More · Meridian" };

export default function MorePage() {
  return <MoreScreen />;
}
