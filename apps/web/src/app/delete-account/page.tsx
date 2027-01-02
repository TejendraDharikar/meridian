import type { Metadata } from "next";
import { parseServerEnv } from "@/config/server-env";
import { DeleteAccountHelp } from "@/features/legal/components/delete-account-help";

export const metadata: Metadata = {
  title: "Delete your account · Meridian",
  description: "How to delete your Meridian account and what happens to your data.",
};

export default function DeleteAccountPage() {
  return <DeleteAccountHelp contactEmail={parseServerEnv(process.env).CONTACT_EMAIL} />;
}
