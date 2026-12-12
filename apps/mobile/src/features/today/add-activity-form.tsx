import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Button } from "@/components/button";
import { Notice } from "@/components/notice";
import { TextField } from "@/components/text-field";
import type { CalendarDate } from "@/lib/dates";
import { checkForm, type FieldErrors } from "@/lib/forms";
import { makeClientId } from "@/lib/ids";
import { getBodyFieldErrors, requestErrorMessage } from "@/lib/problem";
import { SPACING } from "@/lib/theme";
import { addActivityFormSchema } from "./activity-form-schema";
import { useAddActivity } from "./use-activity-writes";

const ADD_FAILED = "Could not add the activity. Please try again.";

interface AddActivityFormProps {
  date: CalendarDate;
  onClose: () => void;
}

/** Title and minutes for a new activity on the day. Closes once it is saved, or queued offline. */
export function AddActivityForm({ date, onClose }: Readonly<AddActivityFormProps>) {
  const addActivity = useAddActivity();
  const [title, setTitle] = useState("");
  const [minutes, setMinutes] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  // One ID per draft: if a save fails after reaching the server, trying again does not add twice.
  const [draftId] = useState(makeClientId);
  const serverFieldErrors = getBodyFieldErrors(addActivity.error);
  const hasOtherError = addActivity.isError && serverFieldErrors.size === 0;

  const submit = () => {
    const checked = checkForm(addActivityFormSchema, { title, minutes });
    setFieldErrors(checked.ok ? {} : checked.errors);
    if (!checked.ok) return;
    addActivity.save({ id: draftId, date, ...checked.values }, { onDone: onClose });
  };

  return (
    <View style={styles.form}>
      {hasOtherError ? (
        <Notice message={requestErrorMessage(addActivity.error, ADD_FAILED)} />
      ) : null}
      <TextField
        label="Title"
        value={title}
        onChangeText={setTitle}
        error={fieldErrors.title ?? serverFieldErrors.get("title")}
        autoFocus
        returnKeyType="next"
      />
      <TextField
        label="Minutes (optional)"
        value={minutes}
        onChangeText={setMinutes}
        error={fieldErrors.minutes ?? serverFieldErrors.get("minutes")}
        keyboardType="number-pad"
        onSubmitEditing={submit}
      />
      <Button
        label="Add"
        pendingLabel="Adding…"
        isPending={addActivity.isPending}
        onPress={submit}
      />
      <Button label="Cancel" variant="secondary" onPress={onClose} />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: SPACING.md },
});
