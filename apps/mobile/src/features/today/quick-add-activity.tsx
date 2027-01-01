import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Button } from "@/components/button";
import { Notice } from "@/components/notice";
import { TextField } from "@/components/text-field";
import type { CalendarDate } from "@/lib/dates";
import { makeClientId } from "@/lib/ids";
import { getBodyFieldErrors, requestErrorMessage } from "@/lib/problem";
import { SPACING } from "@/lib/theme";
import { MAX_TITLE_LENGTH } from "./activity-form-schema";
import { useAddActivity } from "./use-activity-writes";

/** The ID stays with its title: if a save fails after reaching the server, a retry adds no twin. */
const emptyDraft = () => ({ id: makeClientId(), title: "" });

/**
 * Adds activities from just their titles, so planning a day is like writing a list. The box empties
 * at once and keeps the keyboard for the next title; one that fails comes back, unless the next is
 * already being typed.
 */
export function QuickAddActivity({ date }: Readonly<{ date: CalendarDate }>) {
  const addActivity = useAddActivity();
  const [draft, setDraft] = useState(emptyDraft);
  const title = draft.title.trim();

  const submit = () => {
    if (title === "" || addActivity.isPending) return;
    setDraft(emptyDraft());
    addActivity.save(
      { id: draft.id, date, title },
      {
        onError: () => {
          setDraft((next) => (next.title === "" ? draft : next));
        },
      },
    );
  };

  const readError = (): string | undefined => {
    if (!addActivity.isError) return undefined;
    const failed = addActivity.variables.body.title;
    return (
      getBodyFieldErrors(addActivity.error).get("title") ??
      requestErrorMessage(addActivity.error, `Could not add “${failed}”. Please try again.`)
    );
  };

  const error = readError();
  return (
    <View style={styles.form}>
      <View style={styles.row}>
        <View style={styles.field}>
          <TextField
            label="New activity"
            placeholder="Read a chapter"
            value={draft.title}
            onChangeText={(text) => {
              setDraft((current) => ({ ...current, title: text }));
            }}
            maxLength={MAX_TITLE_LENGTH}
            returnKeyType="done"
            // Keeps the keyboard up for the next title.
            submitBehavior="submit"
            onSubmitEditing={submit}
          />
        </View>
        <Button
          label="Add"
          pendingLabel="Adding…"
          isPending={addActivity.isPending}
          isDisabled={title === ""}
          onPress={submit}
        />
      </View>
      {/* Below the row, not in the field, so the button stays level with the box. */}
      {error ? <Notice message={error} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: SPACING.sm },
  row: { flexDirection: "row", alignItems: "flex-end", gap: SPACING.sm },
  field: { flex: 1 },
});
