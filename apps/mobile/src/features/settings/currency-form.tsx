import { useState } from "react";
import { Text } from "react-native";
import { Button } from "@/components/button";
import { ChoiceGroup } from "@/components/choice-group";
import { Notice } from "@/components/notice";
import { TextField } from "@/components/text-field";
import { requestErrorMessage } from "@/lib/problem";
import { useColors } from "@/lib/theme";
import { findCurrencies } from "./currencies";
import type { SettingFormProps } from "./setting-row";
import { useUpdateMe } from "./use-account";

const SAVE_FAILED = "Could not save the currency. Please try again.";

/** Picks the currency new transactions use, from a few common ones or by searching. */
export function CurrencyForm({
  currency: savedCurrency,
  onDone,
  onCancel,
}: Readonly<SettingFormProps & { currency: string }>) {
  const colors = useColors();
  const updateMe = useUpdateMe();
  const [currency, setCurrency] = useState(savedCurrency);
  const [search, setSearch] = useState("");
  const found = findCurrencies(search);

  return (
    <>
      <Text style={{ color: colors.inkMuted }}>
        New transactions use this currency. Existing ones keep theirs.
      </Text>
      {updateMe.isError ? (
        <Notice message={requestErrorMessage(updateMe.error, SAVE_FAILED)} />
      ) : null}
      <TextField
        label="Search currencies"
        value={search}
        onChangeText={setSearch}
        placeholder="Such as rupee or USD"
        autoCorrect={false}
      />
      {found.length > 0 ? (
        <ChoiceGroup
          label={search.trim() === "" ? "Common currencies" : "Found"}
          choices={found}
          value={currency}
          onChange={setCurrency}
        />
      ) : (
        <Text style={{ color: colors.inkMuted }}>No currency like that.</Text>
      )}
      <Button
        label={`Use ${currency}`}
        pendingLabel="Saving…"
        isPending={updateMe.isPending}
        isDisabled={currency === savedCurrency}
        onPress={() => {
          updateMe.mutate(
            { currency },
            {
              onSuccess: () => {
                onDone("Currency saved.");
              },
            },
          );
        }}
      />
      <Button label="Cancel" variant="secondary" onPress={onCancel} />
    </>
  );
}
