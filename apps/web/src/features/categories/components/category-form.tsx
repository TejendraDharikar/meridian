"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { TextField } from "@/components/ui/text-field";
import { getBodyFieldErrors, getProblemMessage, isProblem } from "@/lib/problem";
import { useUpdateCategory } from "../api/use-categories";
import { type CategoryFormValues, categoryFormSchema, MAX_CATEGORY_NAME_LENGTH } from "../schemas";
import type { Category } from "../types";
import { ColorChoice } from "./color-choice";

const HTTP_CONFLICT = 409;

interface CategoryFormProps {
  category: Category;
  onClose: () => void;
}

/** The name's own error: a clash with another category, or the API's message for the field. */
function nameErrorFrom(error: unknown): string | undefined {
  if (isProblem(error) && error.status === HTTP_CONFLICT) {
    return "You already have a category with this name";
  }
  return getBodyFieldErrors(error).get("name");
}

/** Renames and recolours a category in place. */
export function CategoryForm({ category, onClose }: CategoryFormProps) {
  const updateCategory = useUpdateCategory();
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<CategoryFormValues>({
    resolver: zodResolver(categoryFormSchema),
    defaultValues: { name: category.name, color: category.color },
  });

  const onSubmit = handleSubmit((values) => {
    updateCategory.mutate(
      { params: { path: { categoryId: category.id } }, body: values },
      {
        onSuccess: onClose,
        onError: (error) => {
          const message = nameErrorFrom(error);
          if (message) setError("name", { message });
        },
      },
    );
  });

  const showGeneralError = updateCategory.isError && !nameErrorFrom(updateCategory.error);

  return (
    <form
      aria-label={`Edit ${category.name}`}
      onSubmit={(event) => void onSubmit(event)}
      noValidate
      className="flex flex-col gap-4"
    >
      {showGeneralError ? (
        <FormAlert>
          {getProblemMessage(updateCategory.error, "Could not save. Please try again.")}
        </FormAlert>
      ) : null}
      <TextField
        label="Name"
        maxLength={MAX_CATEGORY_NAME_LENGTH}
        error={errors.name?.message}
        {...register("name")}
      />
      <Controller
        control={control}
        name="color"
        render={({ field }) => <ColorChoice value={field.value} onChange={field.onChange} />}
      />
      <div className="flex flex-wrap gap-3">
        <Button type="submit" isPending={updateCategory.isPending} pendingLabel="Saving…">
          Save changes
        </Button>
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
