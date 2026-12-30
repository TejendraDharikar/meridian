import { useState } from "react";
import { Button } from "@/components/button";
import { Notice } from "@/components/notice";
import { TextField } from "@/components/text-field";
import type { Category } from "@/features/money/types";
import { checkForm, type FieldErrors } from "@/lib/forms";
import { getBodyFieldErrors, isProblem, requestErrorMessage } from "@/lib/problem";
import { CATEGORY_COLORS } from "./category-colors";
import { categoryFormSchema } from "./category-form-schema";
import { ColorChoice } from "./color-choice";
import { useCreateCategory, useUpdateCategory } from "./use-category-changes";

const HTTP_CONFLICT = 409;
const DUPLICATE_NAME = "You already have a category with this name";
const SAVE_FAILED = "Could not save the category. Please try again.";

/** The name's own error: a clash with another category, or the API's message for the field. */
function nameErrorFrom(error: unknown): string | undefined {
  if (isProblem(error) && error.status === HTTP_CONFLICT) return DUPLICATE_NAME;
  return getBodyFieldErrors(error).get("name");
}

interface CategoryFormProps {
  /** What a new category is for; an edited one keeps its own. */
  kind: Category["kind"];
  /** The category to edit; left out, the form adds one. */
  category?: Category;
  onClose: () => void;
}

/** Adds a category, or renames and recolours one. */
export function CategoryForm({ kind, category, onClose }: Readonly<CategoryFormProps>) {
  const createCategory = useCreateCategory();
  const updateCategory = useUpdateCategory();
  const save = category ? updateCategory : createCategory;
  const [name, setName] = useState(category?.name ?? "");
  const [color, setColor] = useState<string>(category?.color ?? CATEGORY_COLORS[0].value);
  const [formErrors, setFormErrors] = useState<FieldErrors>({});
  const serverNameError = nameErrorFrom(save.error);

  const submit = () => {
    const checked = checkForm(categoryFormSchema, { name, color });
    setFormErrors(checked.ok ? {} : checked.errors);
    if (!checked.ok) return;
    if (category) {
      updateCategory.mutate({ categoryId: category.id, ...checked.values }, { onSuccess: onClose });
    } else {
      createCategory.mutate({ kind, ...checked.values }, { onSuccess: onClose });
    }
  };

  return (
    <>
      {save.isError && serverNameError === undefined ? (
        <Notice message={requestErrorMessage(save.error, SAVE_FAILED)} />
      ) : null}
      <TextField
        label={category ? `New name for ${category.name}` : "Category name"}
        value={name}
        onChangeText={setName}
        error={formErrors.name ?? serverNameError}
        onSubmitEditing={submit}
      />
      <ColorChoice value={color} onChange={setColor} />
      <Button
        label="Save category"
        pendingLabel="Saving…"
        isPending={save.isPending}
        onPress={submit}
      />
      <Button label="Cancel" variant="secondary" onPress={onClose} />
    </>
  );
}
