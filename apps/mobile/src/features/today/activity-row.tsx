import { Pressable, StyleSheet, Text, View } from "react-native";
import {
  chooseEntryAction,
  ENTRY_ACCESSIBILITY_ACTIONS,
  runEntryAccessibilityAction,
  type EntryActions,
} from "@/components/entry-actions";
import type { Category } from "@/features/money/types";
import { formatMinutes } from "@/lib/dates";
import { MIN_TOUCH_SIZE, RADIUS, SPACING, useColors } from "@/lib/theme";
import type { Activity } from "./use-today";

const CONFIRM_DELETE = "Delete this activity?";

/** "Run, 30m, Health, routine": what a screen reader says for a row, before its checked state. */
function describeActivity(activity: Activity, category: Category | undefined): string {
  return [
    activity.title,
    activity.minutes > 0 ? formatMinutes(activity.minutes) : undefined,
    category?.name,
    activity.routineId ? "routine" : undefined,
  ]
    .filter(Boolean)
    .join(", ");
}

interface ActivityRowProps extends EntryActions {
  activity: Activity;
  category: Category | undefined;
  onToggle: () => void;
}

/** The category's name beside a dot in its colour. */
function CategoryTag({ category }: Readonly<{ category: Category }>) {
  const colors = useColors();
  return (
    <View style={styles.category}>
      <View style={[styles.dot, { backgroundColor: category.color }]} />
      <Text style={[styles.categoryName, { color: colors.inkMuted }]}>{category.name}</Text>
    </View>
  );
}

/** One activity: a tap ticks it, a long press offers Edit and Delete. */
export function ActivityRow({
  activity,
  category,
  onToggle,
  ...actions
}: Readonly<ActivityRowProps>) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: activity.isDone }}
      accessibilityLabel={describeActivity(activity, category)}
      accessibilityHint="Long press to edit or delete"
      accessibilityActions={ENTRY_ACCESSIBILITY_ACTIONS}
      onAccessibilityAction={(event) => {
        runEntryAccessibilityAction(event, activity.title, CONFIRM_DELETE, actions);
      }}
      onPress={onToggle}
      onLongPress={() => {
        chooseEntryAction(activity.title, CONFIRM_DELETE, actions);
      }}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: colors.surface, borderColor: colors.border },
        pressed && styles.pressed,
      ]}
    >
      <Text style={[styles.mark, { color: activity.isDone ? colors.accent : colors.inkMuted }]}>
        {activity.isDone ? "✓" : "○"}
      </Text>
      <View style={styles.text}>
        <Text
          style={[
            styles.title,
            { color: activity.isDone ? colors.inkMuted : colors.ink },
            activity.isDone && styles.doneTitle,
          ]}
        >
          {activity.title}
        </Text>
        {category ? <CategoryTag category={category} /> : null}
      </View>
      {activity.routineId ? (
        <Text style={[styles.tag, { color: colors.inkMuted }]}>Routine</Text>
      ) : null}
      {activity.minutes > 0 ? (
        <Text style={{ color: colors.inkMuted }}>{formatMinutes(activity.minutes)}</Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.md,
    padding: SPACING.md,
    borderRadius: RADIUS,
    borderWidth: 1,
    minHeight: MIN_TOUCH_SIZE,
  },
  mark: { fontSize: 18, width: 20, textAlign: "center" },
  text: { flex: 1, gap: SPACING.xs },
  title: { fontSize: 16 },
  doneTitle: { textDecorationLine: "line-through" },
  category: { flexDirection: "row", alignItems: "center", gap: SPACING.xs },
  dot: { width: 10, height: 10, borderRadius: 5 },
  categoryName: { fontSize: 13 },
  tag: { fontSize: 13, fontWeight: "600" },
  pressed: { opacity: 0.7 },
});
