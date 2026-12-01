"use client";

import { useState } from "react";
import { LoadError } from "@/components/ui/load-error";
import { SegmentedChoice } from "@/components/ui/segmented-choice";
import { ListSkeleton } from "@/components/ui/skeleton";
import { useCategories } from "../api/use-categories";
import type { CategoryKind } from "../types";
import { CategoryRow } from "./category-row";
import { NewCategoryField } from "./new-category-field";

const KIND_OPTIONS: readonly { value: CategoryKind; label: string }[] = [
  { value: "EXPENSE", label: "Expense" },
  { value: "INCOME", label: "Income" },
  { value: "ACTIVITY", label: "Activity" },
];

const EMPTY_MESSAGES: Record<CategoryKind, string> = {
  EXPENSE: "No expense categories yet.",
  INCOME: "No income categories yet.",
  ACTIVITY: "No activity categories yet.",
};

function CategoryList({ kind }: Readonly<{ kind: CategoryKind }>) {
  const categories = useCategories(kind);
  if (categories.isPending) return <ListSkeleton label="Loading categories…" rows={3} />;
  if (categories.isError) {
    return (
      <LoadError onRetry={() => void categories.refetch()}>
        We could not load your categories.
      </LoadError>
    );
  }
  if (categories.data.items.length === 0) {
    return <p className="text-sm text-ink/75">{EMPTY_MESSAGES[kind]}</p>;
  }
  return (
    <ul
      aria-label="Categories"
      className="divide-y divide-ink/10 overflow-hidden rounded-2xl bg-background"
    >
      {categories.data.items.map((category) => (
        <CategoryRow key={category.id} category={category} />
      ))}
    </ul>
  );
}

/** Settings card: rename, recolour, delete and add categories of each kind. */
export function CategoryManager() {
  const [kind, setKind] = useState<CategoryKind>("EXPENSE");
  return (
    <div className="flex flex-col gap-4">
      <SegmentedChoice
        legend="Kind of category"
        name="category-kind"
        options={KIND_OPTIONS}
        value={kind}
        onChange={setKind}
        isLegendHidden
        width="fill"
      />
      <CategoryList kind={kind} />
      {/* key resets the field when the kind changes. */}
      <NewCategoryField key={kind} kind={kind} onCreated={() => undefined} />
    </div>
  );
}
