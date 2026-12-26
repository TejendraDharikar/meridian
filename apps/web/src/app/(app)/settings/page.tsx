import type { Metadata } from "next";
import { CategoryManager } from "@/features/categories/components/category-manager";
import { ReminderSwitches } from "@/features/reminders/components/reminder-switches";
import { AccountSettings } from "@/features/settings/components/account-settings";
import { CurrencySettingsForm } from "@/features/settings/components/currency-settings-form";
import { DeleteAccount } from "@/features/settings/components/delete-account";
import { DataExport } from "@/features/settings/components/data-export";
import { ThemeSettings } from "@/features/settings/components/theme-settings";

const SECTION_CLASSES = "rounded-3xl bg-surface p-5 shadow-sm sm:p-6";

export const metadata: Metadata = { title: "Settings · Meridian" };

export default function SettingsPage() {
  return (
    // One column on phones; two columns of cards from md up, so wide screens are not one long strip.
    // grid-cols-1 caps the column at the screen width; an implicit column grows to fit long text.
    <div className="grid grid-cols-1 gap-4 sm:gap-6 md:grid-cols-2">
      <h1 className="font-display text-3xl font-bold md:col-span-2">Settings</h1>
      <section className={SECTION_CLASSES}>
        <h2 className="mb-4 font-display text-xl font-bold">Appearance</h2>
        <ThemeSettings />
      </section>
      <section className={SECTION_CLASSES}>
        <h2 className="mb-4 font-display text-xl font-bold">Reminders</h2>
        <ReminderSwitches />
      </section>
      <section className={SECTION_CLASSES}>
        <h2 className="mb-4 font-display text-xl font-bold">Money</h2>
        <CurrencySettingsForm />
      </section>
      <section className={SECTION_CLASSES}>
        <h2 className="mb-4 font-display text-xl font-bold">Categories</h2>
        <CategoryManager />
      </section>
      <section className={SECTION_CLASSES}>
        <h2 className="mb-4 font-display text-xl font-bold">Your data</h2>
        <DataExport />
      </section>
      <section className={SECTION_CLASSES}>
        <h2 className="mb-4 font-display text-xl font-bold">Account</h2>
        <AccountSettings />
      </section>
      <section
        aria-labelledby="danger-zone-heading"
        className="rounded-3xl bg-surface p-5 shadow-sm ring-1 ring-danger/40 sm:p-6"
      >
        <h2 id="danger-zone-heading" className="mb-4 font-display text-xl font-bold text-danger">
          Danger zone
        </h2>
        <DeleteAccount />
      </section>
    </div>
  );
}
