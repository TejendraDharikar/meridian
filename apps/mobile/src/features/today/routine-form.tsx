import { useState } from "react";
import { Button } from "@/components/button";
import { Card } from "@/components/card";
import { ChoiceGroup } from "@/components/choice-group";
import { Heading } from "@/components/heading";
import { Notice } from "@/components/notice";
import { TextField } from "@/components/text-field";
import { useCategoriesById } from "@/features/money/use-money";
import { checkForm, type FieldErrors } from "@/lib/forms";
import { getBodyFieldErrors, requestErrorMessage } from "@/lib/problem";
import { ALL_WEEKDAYS, routineFormSchema } from "./routine-form-schema";
import { useCreateRoutine, useUpdateRoutine, type Routine, type ShownDay } from "./use-routines";
import { WeekdayChoice } from "./weekday-choice";

const SAVE_FAILED = "Could not save the routine. Please try again.";
const NO_CATEGORY = "";

/** "None" and the activity categories. */
function useCategoryChoices() {
  const categories = useCategoriesById();
  const choices = [...(categories.data?.values() ?? [])]
    .filter(({ kind }) => kind === "ACTIVITY")
    .map(({ id, name }) => ({ value: id, label: name }));
  return [{ value: NO_CATEGORY, label: "None" }, ...choices];
}

interface RoutineFormProps {
  /** The day on screen, which gets the routine straight away if it is due. */
  day: ShownDay;
  /** The routine to edit; left out, the form adds one. */
  routine?: Routine;
  onClose: () => void;
}

/** Adds or changes a routine: what it is, the days it comes back, how long, and its category. */
export function RoutineForm({ day, routine, onClose }: Readonly<RoutineFormProps>) {
  const createRoutine = useCreateRoutine(day);
  const updateRoutine = useUpdateRoutine(day);
  const save = routine ? updateRoutine : createRoutine;
  const categoryChoices = useCategoryChoices();
  const [title, setTitle] = useState(routine?.title ?? "");
  const [weekdays, setWeekdays] = useState<number[]>(routine?.weekdays ?? [...ALL_WEEKDAYS]);
  const [minutes, setMinutes] = useState(routine?.minutes ? String(routine.minutes) : "");
  const [categoryId, setCategoryId] = useState(routine?.categoryId ?? NO_CATEGORY);
  const [formErrors, setFormErrors] = useState<FieldErrors>({});
  const serverErrors = getBodyFieldErrors(save.error);
  const errorFor = (field: string) => formErrors[field] ?? serverErrors.get(field);

  const submit = () => {
    const checked = checkForm(routineFormSchema, { title, minutes, categoryId, weekdays });
    setFormErrors(checked.ok ? {} : checked.errors);
    if (!checked.ok) return;
    const { categoryId: chosen, ...details } = checked.values;
    const fields = { ...details, weekdays: [...details.weekdays].sort((a, b) => a - b) };
    if (routine) {
      const body = { ...fields, categoryId: chosen === NO_CATEGORY ? null : chosen };
      updateRoutine.mutate({ routineId: routine.id, body }, { onSuccess: onClose });
    } else {
      const body = { ...fields, ...(chosen === NO_CATEGORY ? {} : { categoryId: chosen }) };
      createRoutine.mutate(body, { onSuccess: onClose });
    }
  };

  return (
    <Card>
      <Heading size="card">{routine ? `Edit ${routine.title}` : "New routine"}</Heading>
      {save.isError && serverErrors.size === 0 ? (
        <Notice message={requestErrorMessage(save.error, SAVE_FAILED)} />
      ) : null}
      <TextField label="Title" value={title} onChangeText={setTitle} error={errorFor("title")} />
      <WeekdayChoice value={weekdays} onChange={setWeekdays} error={errorFor("weekdays")} />
      <TextField
        label="Minutes (optional)"
        value={minutes}
        onChangeText={setMinutes}
        error={errorFor("minutes")}
        keyboardType="number-pad"
      />
      <ChoiceGroup
        label="Category"
        choices={categoryChoices}
        value={categoryId}
        onChange={setCategoryId}
        error={errorFor("categoryId")}
      />
      <Button
        label="Save routine"
        pendingLabel="Saving…"
        isPending={save.isPending}
        onPress={submit}
      />
      <Button label="Cancel" variant="secondary" onPress={onClose} />
    </Card>
  );
}
