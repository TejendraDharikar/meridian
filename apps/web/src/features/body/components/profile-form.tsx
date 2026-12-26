"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { SelectField } from "@/components/ui/select-field";
import { TextField } from "@/components/ui/text-field";
import type { CalendarDate } from "@/lib/calendar-date";
import { getProblemMessage } from "@/lib/problem";
import { useSaveBodyProfile } from "../api/use-body-profile";
import { ACTIVITY_LABELS, SEX_LABELS } from "../labels";
import {
  ACTIVITY_LEVELS,
  profileFormSchema,
  type ProfileFormValues,
  SEXES,
  toFormValues,
  toProfile,
} from "../profile-form-schema";
import type { BodyProfile } from "../types";

interface ProfileFormProps {
  profile: BodyProfile;
  today: CalendarDate;
  onSaved: () => void;
  /** Left out when there is nothing to go back to. */
  onCancel?: (() => void) | undefined;
}

export function ProfileForm({ profile, today, onSaved, onCancel }: ProfileFormProps) {
  const saveProfile = useSaveBodyProfile();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileFormSchema(today)),
    defaultValues: toFormValues(profile),
  });
  const onSubmit = handleSubmit((values) => {
    saveProfile.mutate({ body: toProfile(values) }, { onSuccess: onSaved });
  });

  return (
    <form
      aria-label="Your details"
      noValidate
      onSubmit={(event) => void onSubmit(event)}
      className="flex flex-col gap-4"
    >
      {saveProfile.isError ? (
        <FormAlert>
          {getProblemMessage(saveProfile.error, "Could not save. Please try again.")}
        </FormAlert>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Height (cm)"
          inputMode="decimal"
          autoComplete="off"
          hint="5 ft 7 in is 170 cm"
          error={errors.height?.message}
          {...register("height")}
        />
        <TextField
          label="Birth date"
          type="date"
          max={today}
          autoComplete="bday"
          error={errors.birthDate?.message}
          {...register("birthDate")}
        />
        <SelectField
          label="Sex (for the calorie formula only)"
          error={errors.sex?.message}
          {...register("sex")}
        >
          <option value="">Not set</option>
          {SEXES.map((sex) => (
            <option key={sex} value={sex}>
              {SEX_LABELS[sex]}
            </option>
          ))}
        </SelectField>
        <SelectField
          label="Activity in a normal week"
          className="w-full"
          error={errors.activityLevel?.message}
          {...register("activityLevel")}
        >
          <option value="">Not set</option>
          {ACTIVITY_LEVELS.map((level) => (
            <option key={level} value={level}>
              {ACTIVITY_LABELS[level]}
            </option>
          ))}
        </SelectField>
        <TextField
          label="Goal weight (kg)"
          inputMode="decimal"
          autoComplete="off"
          hint="Leave empty to keep your weight"
          error={errors.goalWeight?.message}
          {...register("goalWeight")}
        />
      </div>
      <div className="flex flex-wrap gap-3">
        <Button type="submit" isPending={saveProfile.isPending} pendingLabel="Saving…">
          Save details
        </Button>
        {onCancel ? (
          <Button type="button" variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
        ) : null}
      </div>
    </form>
  );
}
