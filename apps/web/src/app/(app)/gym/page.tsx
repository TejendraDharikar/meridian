import type { Metadata } from "next";
import { GymScreen } from "@/features/gym/components/gym-screen";

export const metadata: Metadata = { title: "Gym · Meridian" };

export default function GymPage() {
  return <GymScreen />;
}
