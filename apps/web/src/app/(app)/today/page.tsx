import type { Metadata } from "next";
import { TodayScreen } from "@/features/activities/components/today-screen";

export const metadata: Metadata = { title: "Today · Meridian" };

export default async function TodayPage({ searchParams }: PageProps<"/today">) {
  const { date } = await searchParams;
  return <TodayScreen requestedDate={typeof date === "string" ? date : undefined} />;
}
