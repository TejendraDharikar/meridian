import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { confirmDelete } from "@/components/entry-actions";
import { Notice } from "@/components/notice";
import { TextButton } from "@/components/text-button";
import type { Category } from "@/features/money/types";
import { requestErrorMessage } from "@/lib/problem";
import { SPACING, useColors } from "@/lib/theme";
import { CategoryForm } from "./category-form";
import { useDeleteCategory } from "./use-category-changes";

const DOT_SIZE = 12;
const DELETE_FAILED = "Could not delete the category. Please try again.";

/** What a delete does to the entries that use the category. */
const DELETE_CONSEQUENCES: Record<Category["kind"], string> = {
  EXPENSE: "Its expenses stay, without a category. Its budget, if it has one, is deleted.",
  INCOME: "Its income stays, without a category.",
  ACTIVITY: "Its activities stay, without a category.",
};

/** One category with its colour, edited in place and deleted after a confirm. */
export function CategoryRow({ category }: Readonly<{ category: Category }>) {
  const colors = useColors();
  const deleteCategory = useDeleteCategory();
  const [isEditing, setIsEditing] = useState(false);
  const { name, kind } = category;

  if (isEditing) {
    return (
      <CategoryForm
        kind={kind}
        category={category}
        onClose={() => {
          setIsEditing(false);
        }}
      />
    );
  }
  return (
    <View>
      <View style={styles.row}>
        <View style={[styles.dot, { backgroundColor: category.color }]} />
        <Text style={[styles.name, { color: colors.ink }]}>{name}</Text>
        <TextButton
          label="Edit"
          accessibilityLabel={`Edit ${name}`}
          onPress={() => {
            setIsEditing(true);
          }}
        />
        <TextButton
          label="Delete"
          accessibilityLabel={`Delete ${name}`}
          tone="danger"
          isDisabled={deleteCategory.isPending}
          onPress={() => {
            confirmDelete(`Delete ${name}?`, DELETE_CONSEQUENCES[kind], () => {
              deleteCategory.mutate(category.id);
            });
          }}
        />
      </View>
      {deleteCategory.isError ? (
        <Notice message={requestErrorMessage(deleteCategory.error, DELETE_FAILED)} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: SPACING.sm },
  dot: { width: DOT_SIZE, height: DOT_SIZE, borderRadius: DOT_SIZE / 2 },
  name: { flex: 1, fontSize: 16, fontWeight: "600" },
});
