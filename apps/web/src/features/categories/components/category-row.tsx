"use client";

import { useState } from "react";
import { DeleteConfirmation } from "@/components/ui/delete-confirmation";
import { RowActions } from "@/components/ui/row-actions";
import { getProblemMessage } from "@/lib/problem";
import { useDeleteCategory } from "../api/use-categories";
import type { Category } from "../types";
import { CategoryForm } from "./category-form";

/** What deleting does to the items that use the category, in the words of its kind. */
function deleteConsequence(category: Category): string {
  if (category.kind === "EXPENSE") {
    return "Its expenses become Uncategorised, and its budget, if it has one, is deleted.";
  }
  if (category.kind === "INCOME") return "Its income becomes Uncategorised.";
  return "Its activities become Uncategorised.";
}

function ConfirmCategoryDelete({
  category,
  onCancel,
}: Readonly<{ category: Category; onCancel: () => void }>) {
  const deleteCategory = useDeleteCategory();
  return (
    <DeleteConfirmation
      label={`Delete ${category.name}?`}
      isPending={deleteCategory.isPending}
      errorMessage={
        deleteCategory.isError
          ? getProblemMessage(deleteCategory.error, "Could not delete. Please try again.")
          : undefined
      }
      onConfirm={() => {
        deleteCategory.mutate({ params: { path: { categoryId: category.id } } });
      }}
      onCancel={onCancel}
    >
      Delete {category.name}? {deleteConsequence(category)}
    </DeleteConfirmation>
  );
}

type RowMode = "view" | "edit" | "confirmDelete";

/** One category with its colour, edited in place and deleted after a confirmation. */
export function CategoryRow({ category }: Readonly<{ category: Category }>) {
  const [mode, setMode] = useState<RowMode>("view");
  const showView = () => {
    setMode("view");
  };

  if (mode === "edit") {
    return (
      <li className="p-4 motion-safe:animate-row-in">
        <CategoryForm category={category} onClose={showView} />
      </li>
    );
  }
  if (mode === "confirmDelete") {
    return (
      <li className="p-4 motion-safe:animate-row-in">
        <ConfirmCategoryDelete category={category} onCancel={showView} />
      </li>
    );
  }
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-3 py-1 pr-1 pl-4 motion-safe:animate-row-in">
      <span className="flex min-w-0 items-center gap-2 font-semibold">
        <span
          aria-hidden="true"
          className="size-3 shrink-0 rounded-full"
          style={{ backgroundColor: category.color }}
        />
        <span className="break-words">{category.name}</span>
      </span>
      <RowActions
        editLabel={`Edit ${category.name}`}
        deleteLabel={`Delete ${category.name}`}
        onEdit={() => {
          setMode("edit");
        }}
        onDelete={() => {
          setMode("confirmDelete");
        }}
      />
    </li>
  );
}
