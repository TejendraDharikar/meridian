import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Button } from "@/components/button";
import { ChoiceGroup } from "@/components/choice-group";
import { DateField } from "@/components/date-field";
import { Notice } from "@/components/notice";
import { TextField } from "@/components/text-field";
import type { CalendarDate } from "@/lib/dates";
import { checkForm, type FieldErrors } from "@/lib/forms";
import { makeClientId } from "@/lib/ids";
import { getBodyFieldErrors, requestErrorMessage } from "@/lib/problem";
import { SPACING } from "@/lib/theme";
import { NO_CATEGORY, useActivityCategoryChoices } from "./activity-categories";
import { activityFormSchema } from "./activity-form-schema";
import { useAddActivity, useEditActivity } from "./use-activity-writes";
import type { Activity } from "./use-today";

const ADD_FAILED = "Could not add the activity. Please try again.";
const EDIT_FAILED = "Could not save the activity. Please try again.";

interface ActivityFormProps {
  /** The day a new activity goes on. */
  date: CalendarDate;
  /** The activity to edit; left out, the form adds a new one. */
  activity?: Activity;
  onClose: () => void;
}

/**
 * Title, minutes and category for a new activity on the day, or for one being edited, which can also
 * move to another day. Closes once it is saved, or queued offline.
 */
export function ActivityForm({ date, activity, onClose }: Readonly<ActivityFormProps>) {
  const addActivity = useAddActivity();
  const editActivity = useEditActivity();
  const save = activity ? editActivity : addActivity;
  const [title, setTitle] = useState(activity?.title ?? "");
  const [minutes, setMinutes] = useState(activity?.minutes ? String(activity.minutes) : "");
  const categoryChoices = useActivityCategoryChoices();
  const [categoryId, setCategoryId] = useState(activity?.categoryId ?? NO_CATEGORY);
  const [day, setDay] = useState(activity?.date ?? date);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  // One ID per draft: if a save fails after reaching the server, trying again does not add twice.
  const [draftId] = useState(makeClientId);
  const serverFieldErrors = getBodyFieldErrors(save.error);
  const hasOtherError = save.isError && serverFieldErrors.size === 0;

  const submit = () => {
    const checked = checkForm(activityFormSchema, { title, minutes });
    setFieldErrors(checked.ok ? {} : checked.errors);
    if (!checked.ok) return;
    const category = categoryId === NO_CATEGORY ? null : categoryId;
    if (activity) {
      const changes = {
        ...checked.values,
        // Left out when untouched, so a change made on another device meanwhile stays.
        ...(category === activity.categoryId ? {} : { categoryId: category }),
        ...(day === activity.date ? {} : { date: day }),
      };
      editActivity.save(activity, changes, { onDone: onClose });
    } else {
      const body = { id: draftId, date, ...checked.values };
      addActivity.save(category === null ? body : { ...body, categoryId: category }, {
        onDone: onClose,
      });
    }
  };

  return (
    <View style={styles.form}>
      {hasOtherError ? (
        <Notice message={requestErrorMessage(save.error, activity ? EDIT_FAILED : ADD_FAILED)} />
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
      <ChoiceGroup
        label="Category"
        choices={categoryChoices}
        value={categoryId}
        onChange={setCategoryId}
        error={serverFieldErrors.get("categoryId")}
      />
      {activity ? (
        <DateField
          label="Date"
          value={day}
          onChange={setDay}
          error={serverFieldErrors.get("date")}
        />
      ) : null}
      <Button
        label={activity ? "Save" : "Add"}
        pendingLabel={activity ? "Saving…" : "Adding…"}
        isPending={save.isPending}
        onPress={submit}
      />
      <Button label="Cancel" variant="secondary" onPress={onClose} />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: SPACING.md },
});
