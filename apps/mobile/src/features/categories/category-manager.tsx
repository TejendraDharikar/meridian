import { useState } from "react";
import { Text } from "react-native";
import { Button } from "@/components/button";
import { ChoiceGroup, type Choice } from "@/components/choice-group";
import { Notice } from "@/components/notice";
import type { Category } from "@/features/money/types";
import { useCategoriesById } from "@/features/money/use-money";
import { requestErrorMessage } from "@/lib/problem";
import { useColors } from "@/lib/theme";
import { CategoryForm } from "./category-form";
import { CategoryRow } from "./category-row";

const LOAD_FAILED = "Could not load your categories. Pull down to try again.";

const KIND_CHOICES: readonly Choice<Category["kind"]>[] = [
  { value: "EXPENSE", label: "Expense" },
  { value: "INCOME", label: "Income" },
  { value: "ACTIVITY", label: "Activity" },
];

/** Add, rename, recolour and delete the categories of each kind. */
export function CategoryManager() {
  const colors = useColors();
  const categories = useCategoriesById();
  const [kind, setKind] = useState<Category["kind"]>("EXPENSE");
  const [isAdding, setIsAdding] = useState(false);
  const shown = [...(categories.data?.values() ?? [])].filter((category) => category.kind === kind);

  return (
    <>
      <ChoiceGroup
        label="Used for"
        choices={KIND_CHOICES}
        value={kind}
        onChange={(chosen) => {
          setIsAdding(false);
          setKind(chosen);
        }}
      />
      {categories.error ? (
        <Notice message={requestErrorMessage(categories.error, LOAD_FAILED)} />
      ) : null}
      {shown.map((category) => (
        <CategoryRow key={category.id} category={category} />
      ))}
      {categories.data && shown.length === 0 ? (
        <Text style={{ color: colors.inkMuted }}>None yet.</Text>
      ) : null}
      {isAdding ? (
        <CategoryForm
          kind={kind}
          onClose={() => {
            setIsAdding(false);
          }}
        />
      ) : (
        <Button
          label="Add category"
          variant="secondary"
          onPress={() => {
            setIsAdding(true);
          }}
        />
      )}
    </>
  );
}
