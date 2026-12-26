import { useState } from "react";
import { Button } from "@/components/button";
import { Card } from "@/components/card";
import { DateField } from "@/components/date-field";
import { Heading } from "@/components/heading";
import { Notice } from "@/components/notice";
import { TextField } from "@/components/text-field";
import { addDays, type CalendarDate } from "@/lib/dates";
import { checkForm, type FieldErrors } from "@/lib/forms";
import { getBodyFieldErrors, requestErrorMessage } from "@/lib/problem";
import { MAX_DESCRIPTION_LENGTH, MAX_TITLE_LENGTH, planFormSchema } from "./schemas";
import type { Plan } from "./types";
import { useCreatePlan, useUpdatePlan } from "./use-plans";

const SAVE_FAILED = "Could not save the plan. Please try again.";
const DEFAULT_PLAN_DAYS = 7;

interface PlanFormProps {
  /** The plan to edit; left out, the form adds one. */
  plan?: Plan;
  today: CalendarDate;
  onClose: () => void;
}

/** Title, dates and description of a plan. */
export function PlanForm({ plan, today, onClose }: Readonly<PlanFormProps>) {
  const createPlan = useCreatePlan();
  const updatePlan = useUpdatePlan();
  const save = plan ? updatePlan : createPlan;
  const [title, setTitle] = useState(plan?.title ?? "");
  const [startDate, setStartDate] = useState(plan?.startDate ?? today);
  const [endDate, setEndDate] = useState(plan?.endDate ?? addDays(today, DEFAULT_PLAN_DAYS - 1));
  const [description, setDescription] = useState(plan?.description ?? "");
  const [formErrors, setFormErrors] = useState<FieldErrors>({});
  const serverErrors = getBodyFieldErrors(save.error);
  const errorFor = (field: string) => formErrors[field] ?? serverErrors.get(field);

  const submit = () => {
    const checked = checkForm(planFormSchema, { title, startDate, endDate, description });
    setFormErrors(checked.ok ? {} : checked.errors);
    if (!checked.ok) return;
    const { description: text, ...details } = checked.values;
    const trimmed = text.trim();
    if (plan) {
      const body = { ...details, description: trimmed === "" ? null : trimmed };
      updatePlan.mutate({ planId: plan.id, body }, { onSuccess: onClose });
    } else {
      const body = { ...details, ...(trimmed === "" ? {} : { description: trimmed }) };
      createPlan.mutate(body, { onSuccess: onClose });
    }
  };

  return (
    <Card>
      <Heading size="card">{plan ? `Edit ${plan.title}` : "New plan"}</Heading>
      <TextField
        label="Title"
        value={title}
        maxLength={MAX_TITLE_LENGTH}
        onChangeText={setTitle}
        error={errorFor("title")}
      />
      <DateField
        label="Start"
        value={startDate}
        onChange={setStartDate}
        error={errorFor("startDate")}
      />
      <DateField label="End" value={endDate} onChange={setEndDate} error={errorFor("endDate")} />
      <TextField
        label="Description (optional)"
        value={description}
        maxLength={MAX_DESCRIPTION_LENGTH}
        multiline
        onChangeText={setDescription}
        error={errorFor("description")}
      />
      {save.isError && serverErrors.size === 0 ? (
        <Notice message={requestErrorMessage(save.error, SAVE_FAILED)} />
      ) : null}
      <Button
        label="Save plan"
        pendingLabel="Saving…"
        isPending={save.isPending}
        onPress={submit}
      />
      <Button label="Cancel" variant="secondary" onPress={onClose} />
    </Card>
  );
}
