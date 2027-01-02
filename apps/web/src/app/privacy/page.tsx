import type { Metadata } from "next";
import { parseServerEnv } from "@/config/server-env";
import { PrivacyPolicy } from "@/features/legal/components/privacy-policy";

export const metadata: Metadata = {
  title: "Privacy policy · Meridian",
  description: "What Meridian stores, what it is used for, who handles it and how to delete it.",
};

export default function PrivacyPage() {
  return <PrivacyPolicy contactEmail={parseServerEnv(process.env).CONTACT_EMAIL} />;
}
