import { useState } from "react";
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/button";
import { Notice } from "@/components/notice";
import { OfflineNotice } from "@/components/offline-notice";
import { PeriodSwitcher } from "@/components/period-switcher";
import { WaitingSaves } from "@/features/offline/waiting-saves";
import { addDays, describeDay, formatMinutes } from "@/lib/dates";
import { getProblemMessage, requestErrorMessage } from "@/lib/problem";
import { MIN_TOUCH_SIZE, RADIUS, SPACING, useColors } from "@/lib/theme";
import { AddActivityForm } from "./add-activity-form";
import { useActivitiesWithWaitingSaves, useTickActivity } from "./use-activity-writes";
import { useDayActivities, useMe, useToday, type Activity } from "./use-today";

const LOAD_FAILED = "Could not load this day's activities. Pull down to try again.";
const TICK_FAILED = "Could not save that tick. Please try again.";

/** "Run, 30m": what a screen reader says for a row, before its checked state. */
function describeActivity(activity: Activity): string {
  return activity.minutes > 0
    ? `${activity.title}, ${formatMinutes(activity.minutes)}`
    : activity.title;
}

interface ActivityRowProps {
  activity: Activity;
  onToggle: (activity: Activity) => void;
}

function ActivityRow({ activity, onToggle }: Readonly<ActivityRowProps>) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: activity.isDone }}
      accessibilityLabel={describeActivity(activity)}
      onPress={() => {
        onToggle(activity);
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
      <Text
        style={[
          styles.rowTitle,
          { color: activity.isDone ? colors.inkMuted : colors.ink },
          activity.isDone && styles.doneTitle,
        ]}
      >
        {activity.title}
      </Text>
      {activity.minutes > 0 ? (
        <Text style={{ color: colors.inkMuted }}>{formatMinutes(activity.minutes)}</Text>
      ) : null}
    </Pressable>
  );
}

/** One day's activities, today first; the arrows step through other days. */
export function TodayScreen() {
  const colors = useColors();
  const me = useMe();
  const today = useToday();
  // Days from today rather than a date, so the screen moves on by itself after midnight.
  const [dayOffset, setDayOffset] = useState(0);
  const date = today ? addDays(today, dayOffset) : undefined;
  const activities = useDayActivities(date);
  const tick = useTickActivity();
  const [isAdding, setIsAdding] = useState(false);
  const shown = useActivitiesWithWaitingSaves(date, activities.data);
  const items = shown ?? [];
  const doneCount = items.filter((activity) => activity.isDone).length;
  const error = me.error ?? activities.error;
  const isRefreshing = me.isRefetching || activities.isRefetching;

  const showDay = (offset: number) => {
    // A half-typed activity belongs to the day it was started on.
    setIsAdding(false);
    setDayOffset(offset);
  };

  const refresh = () => {
    void me.refetch();
    void activities.refetch();
  };

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <FlatList
        data={items}
        keyExtractor={(activity) => activity.id}
        renderItem={({ item }) => (
          <ActivityRow
            activity={item}
            onToggle={(activity) => {
              void tick.tick(activity, !activity.isDone);
            }}
          />
        )}
        contentContainerStyle={styles.content}
        // The add form opens with the keyboard up; without this, the first tap on a button or
        // choice only closes the keyboard.
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={refresh} />}
        ListHeaderComponent={
          <View style={styles.header}>
            {today && date ? (
              <PeriodSwitcher
                label={describeDay(date, today)}
                previousLabel="Previous day"
                nextLabel="Next day"
                onPrevious={() => {
                  showDay(dayOffset - 1);
                }}
                onNext={() => {
                  showDay(dayOffset + 1);
                }}
              />
            ) : (
              <Text accessibilityRole="header" style={[styles.title, { color: colors.ink }]}>
                Today
              </Text>
            )}
            {dayOffset === 0 ? null : (
              <Button
                label="Back to today"
                variant="secondary"
                onPress={() => {
                  showDay(0);
                }}
              />
            )}
            {me.data ? (
              <Text style={{ color: colors.inkMuted }}>Hello, {me.data.displayName}</Text>
            ) : null}
            {shown && items.length > 0 ? (
              <Text style={[styles.progress, { color: colors.ink }]}>
                {doneCount} of {items.length} done
              </Text>
            ) : null}
            <OfflineNotice />
            <WaitingSaves />
            {error ? <Notice message={getProblemMessage(error, LOAD_FAILED)} /> : null}
            {date && isAdding ? (
              <AddActivityForm
                date={date}
                onClose={() => {
                  setIsAdding(false);
                }}
              />
            ) : null}
            {date && !isAdding ? (
              <Button
                label="Add activity"
                onPress={() => {
                  setIsAdding(true);
                }}
              />
            ) : null}
            {tick.isError ? (
              <Notice message={requestErrorMessage(tick.error, TICK_FAILED)} />
            ) : null}
          </View>
        }
        ListEmptyComponent={
          error && !activities.data ? undefined : (
            <Text style={{ color: colors.inkMuted }}>
              {shown ? "Nothing planned for this day yet." : "Loading…"}
            </Text>
          )
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: SPACING.lg, gap: SPACING.sm },
  header: { gap: SPACING.xs, marginBottom: SPACING.md },
  title: { fontSize: 28, fontWeight: "700" },
  progress: { fontSize: 16, fontWeight: "600", marginTop: SPACING.sm },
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
  rowTitle: { flex: 1, fontSize: 16 },
  doneTitle: { textDecorationLine: "line-through" },
  pressed: { opacity: 0.7 },
});
