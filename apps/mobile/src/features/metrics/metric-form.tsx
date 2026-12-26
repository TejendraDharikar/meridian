import { useState } from "react";
import { Button } from "@/components/button";
import { Card } from "@/components/card";
import { Heading } from "@/components/heading";
import { Notice } from "@/components/notice";
import { TextField } from "@/components/text-field";
import { checkForm, type FieldErrors } from "@/lib/forms";
import { getBodyFieldErrors, isProblem, requestErrorMessage } from "@/lib/problem";
import {
  MAX_NAME_LENGTH,
  MAX_UNIT_LENGTH,
  metricFormSchema,
  parseGoalField,
} from "./metric-form-schema";
import type { Metric } from "./types";
import type { MetricDetails } from "./use-metrics";

const HTTP_CONFLICT = 409;
const DUPLICATE_NAME = "You already have a metric with this name";
const SAVE_FAILED = "Could not save the metric. Please try again.";

/** Server errors by field; a conflict can only be about the name. */
function serverFieldErrors(error: unknown): FieldErrors {
  if (isProblem(error) && error.status === HTTP_CONFLICT) return { name: DUPLICATE_NAME };
  return Object.fromEntries(getBodyFieldErrors(error));
}

function goalText(value: number | null | undefined): string {
  return value === null || value === undefined ? "" : String(value);
}

interface MetricFormProps {
  /** The metric to edit; left out, the form is for a new one. */
  metric?: Metric;
  save: { isPending: boolean; error: unknown };
  onSubmit: (details: MetricDetails) => void;
  onCancel: () => void;
}

/** Name, unit and daily goal of a metric. */
export function MetricForm({ metric, save, onSubmit, onCancel }: Readonly<MetricFormProps>) {
  const [name, setName] = useState(metric?.name ?? "");
  const [unit, setUnit] = useState(metric?.unit ?? "");
  const [goalMin, setGoalMin] = useState(goalText(metric?.goalMin));
  const [goalMax, setGoalMax] = useState(goalText(metric?.goalMax));
  const [formErrors, setFormErrors] = useState<FieldErrors>({});
  const serverErrors = serverFieldErrors(save.error);
  const errors = { ...serverErrors, ...formErrors };
  const hasOtherError = Boolean(save.error) && Object.keys(serverErrors).length === 0;

  const submit = () => {
    const checked = checkForm(metricFormSchema, { name, unit, goalMin, goalMax });
    setFormErrors(checked.ok ? {} : checked.errors);
    if (!checked.ok) return;
    onSubmit({
      name: checked.values.name,
      unit: checked.values.unit || null,
      goalMin: parseGoalField(goalMin),
      goalMax: parseGoalField(goalMax),
    });
  };

  return (
    <Card>
      <Heading size="card">{metric ? `Edit ${metric.name}` : "New metric"}</Heading>
      <TextField
        label="Name"
        value={name}
        maxLength={MAX_NAME_LENGTH}
        onChangeText={setName}
        error={errors.name}
      />
      <TextField
        label="Unit (optional)"
        value={unit}
        maxLength={MAX_UNIT_LENGTH}
        placeholder="hours"
        autoCapitalize="none"
        onChangeText={setUnit}
        error={errors.unit}
      />
      <TextField
        label="Daily goal: at least (optional)"
        value={goalMin}
        keyboardType="numeric"
        onChangeText={setGoalMin}
        error={errors.goalMin}
      />
      <TextField
        label="Daily goal: at most (optional)"
        value={goalMax}
        keyboardType="numeric"
        onChangeText={setGoalMax}
        error={errors.goalMax}
      />
      {hasOtherError ? <Notice message={requestErrorMessage(save.error, SAVE_FAILED)} /> : null}
      <Button
        label="Save metric"
        pendingLabel="Saving…"
        isPending={save.isPending}
        onPress={submit}
      />
      <Button label="Cancel" variant="secondary" onPress={onCancel} />
    </Card>
  );
}
