import { useState } from "react";
import { Button } from "@/components/button";
import { ChoiceGroup } from "@/components/choice-group";
import { Notice } from "@/components/notice";
import { PickerField } from "@/components/picker-field";
import { TextButton } from "@/components/text-button";
import { TextField } from "@/components/text-field";
import { pickDate } from "@/lib/date-picker";
import { type CalendarDate, formatFullDate } from "@/lib/dates";
import { checkForm, type FieldErrors } from "@/lib/forms";
import { requestErrorMessage } from "@/lib/problem";
import { ACTIVITY_LABELS, SEX_LABELS } from "./labels";
import {
  ACTIVITY_LEVELS,
  profileFormSchema,
  type ProfileFormValues,
  SEXES,
  toFormValues,
  toProfile,
} from "./profile-form-schema";
import type { BodyProfile } from "./types";
import { useSaveBodyProfile } from "./use-body-profile";

const SAVE_FAILED = "Could not save. Please try again.";
/** Where the calendar opens before a birth date is chosen; closer than today for most adults. */
const FIRST_SHOWN_BIRTH_DATE: CalendarDate = "2000-01-01";

const SEX_CHOICES = [
  { value: "", label: "Not set" },
  ...SEXES.map((value) => ({ value, label: SEX_LABELS[value] })),
] as const;
const ACTIVITY_CHOICES = [
  { value: "", label: "Not set" },
  ...ACTIVITY_LEVELS.map((value) => ({ value, label: ACTIVITY_LABELS[value] })),
] as const;

interface ProfileFormProps {
  profile: BodyProfile;
  today: CalendarDate;
  onSaved: () => void;
  /** Left out when there is nothing to go back to. */
  onCancel?: (() => void) | undefined;
}

/** Height, birth date, sex, activity and goal weight; every one may stay blank. */
export function ProfileForm({ profile, today, onSaved, onCancel }: Readonly<ProfileFormProps>) {
  const saveProfile = useSaveBodyProfile();
  const [values, setValues] = useState<ProfileFormValues>(() => toFormValues(profile));
  const [errors, setErrors] = useState<FieldErrors>({});
  const change = (changes: Partial<ProfileFormValues>) => {
    setValues((current) => ({ ...current, ...changes }));
  };
  const submit = () => {
    const checked = checkForm(profileFormSchema(today), values);
    setErrors(checked.ok ? {} : checked.errors);
    if (checked.ok) saveProfile.mutate(toProfile(checked.values), { onSuccess: onSaved });
  };

  return (
    <>
      <TextField
        label="Height (cm)"
        value={values.height}
        placeholder="5 ft 7 in is 170"
        keyboardType="decimal-pad"
        error={errors.height}
        onChangeText={(height) => {
          change({ height });
        }}
      />
      <PickerField
        label="Birth date"
        text={values.birthDate === "" ? "Not set" : formatFullDate(values.birthDate)}
        hint="Opens a calendar"
        error={errors.birthDate}
        onPress={() => {
          pickDate({
            value: values.birthDate || FIRST_SHOWN_BIRTH_DATE,
            onPick: (birthDate) => {
              change({ birthDate });
            },
          });
        }}
      />
      {values.birthDate === "" ? null : (
        <TextButton
          label="Clear birth date"
          onPress={() => {
            change({ birthDate: "" });
          }}
        />
      )}
      <ChoiceGroup
        label="Sex (for the calorie formula only)"
        choices={SEX_CHOICES}
        value={values.sex}
        onChange={(sex) => {
          change({ sex });
        }}
      />
      <ChoiceGroup
        label="Activity in a normal week"
        choices={ACTIVITY_CHOICES}
        value={values.activityLevel}
        onChange={(activityLevel) => {
          change({ activityLevel });
        }}
      />
      <TextField
        label="Goal weight (kg)"
        value={values.goalWeight}
        placeholder="Empty keeps your weight"
        keyboardType="decimal-pad"
        error={errors.goalWeight}
        onChangeText={(goalWeight) => {
          change({ goalWeight });
        }}
      />
      {saveProfile.isError ? (
        <Notice message={requestErrorMessage(saveProfile.error, SAVE_FAILED)} />
      ) : null}
      <Button
        label="Save details"
        pendingLabel="Saving…"
        isPending={saveProfile.isPending}
        onPress={submit}
      />
      {onCancel ? <Button label="Cancel" variant="secondary" onPress={onCancel} /> : null}
    </>
  );
}
