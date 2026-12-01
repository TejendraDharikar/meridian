"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { SelectField } from "@/components/ui/select-field";
import { useCurrentUser } from "@/features/auth/api/use-current-user";
import { getProblemMessage } from "@/lib/problem";
import { useUpdateCurrentUser } from "../api/use-update-current-user";
import { listCurrencyOptions } from "../currencies";

const CURRENCY_OPTIONS = listCurrencyOptions();

/** Picks the currency new transactions use. Existing transactions keep their own currency. */
export function CurrencySettingsForm() {
  const currentUser = useCurrentUser();
  const updateUser = useUpdateCurrentUser();
  const [selected, setSelected] = useState<string | undefined>(undefined);
  if (!currentUser.data) return null;

  const currency = selected ?? currentUser.data.currency;
  const isUnchanged = currency === currentUser.data.currency;

  return (
    <form
      aria-label="Currency settings"
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        updateUser.mutate({ body: { currency } });
      }}
    >
      {updateUser.isError ? (
        <FormAlert>
          {getProblemMessage(updateUser.error, "Could not save. Please try again.")}
        </FormAlert>
      ) : null}
      <SelectField
        label="Currency"
        value={currency}
        onChange={(event) => {
          setSelected(event.target.value);
          updateUser.reset();
        }}
      >
        {CURRENCY_OPTIONS.map((option) => (
          <option key={option.code} value={option.code}>
            {option.label}
          </option>
        ))}
      </SelectField>
      <p className="text-sm text-ink/75">
        New transactions use this currency. Existing ones keep theirs, and totals are shown per
        currency.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="submit"
          className="w-full sm:w-auto"
          disabled={isUnchanged}
          isPending={updateUser.isPending}
          pendingLabel="Saving…"
        >
          Save currency
        </Button>
        {updateUser.isSuccess && isUnchanged ? (
          <p role="status" className="text-sm font-semibold text-accent">
            Saved
          </p>
        ) : null}
      </div>
    </form>
  );
}
