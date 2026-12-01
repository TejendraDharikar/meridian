"use client";

import { useCurrentUser } from "@/features/auth/api/use-current-user";
import { LogoutButton } from "@/features/auth/components/logout-button";
import { AccountRow } from "./account-row";
import { EmailChangeForm } from "./email-change-form";
import { NameForm } from "./name-form";
import { PasswordChangeForm } from "./password-change-form";

// Stands in for the password, which is never sent to the browser.
const HIDDEN_PASSWORD = "••••••••••••";

/** Name, email and password, each changed in place, and the way out. */
export function AccountSettings() {
  const currentUser = useCurrentUser();
  if (!currentUser.data) return null;
  const { displayName, email } = currentUser.data;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col divide-y divide-ink/10">
        <AccountRow
          label="Name"
          value={displayName}
          changeLabel="Change name"
          renderForm={(props) => <NameForm displayName={displayName} {...props} />}
        />
        <AccountRow
          label="Email"
          value={email}
          changeLabel="Change email"
          renderForm={(props) => <EmailChangeForm {...props} />}
        />
        <AccountRow
          label="Password"
          value={<span aria-label="Hidden">{HIDDEN_PASSWORD}</span>}
          changeLabel="Change password"
          renderForm={(props) => <PasswordChangeForm {...props} />}
        />
      </div>
      <LogoutButton className="w-full sm:w-auto sm:self-start" />
    </div>
  );
}
