import type { Metadata } from "next";
import { MoneyScreen } from "@/features/money/components/money-screen";

export const metadata: Metadata = { title: "Money · Meridian" };

export default async function MoneyPage({ searchParams }: PageProps<"/money">) {
  const { month, view } = await searchParams;
  return (
    <MoneyScreen
      requestedMonth={typeof month === "string" ? month : undefined}
      requestedView={typeof view === "string" ? view : undefined}
    />
  );
}
