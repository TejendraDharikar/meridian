import { useState } from "react";
import { FlatList, RefreshControl, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/button";
import { Notice } from "@/components/notice";
import { OfflineNotice } from "@/components/offline-notice";
import { PeriodSwitcher } from "@/components/period-switcher";
import { TextButton } from "@/components/text-button";
import { WeeklyReview } from "@/features/insights/weekly-review-card";
import { useCategoriesById } from "@/features/money/use-money";
import { WaitingSaves } from "@/features/offline/waiting-saves";
import { addDays, describeDay } from "@/lib/dates";
import { getProblemMessage, requestErrorMessage } from "@/lib/problem";
import { SPACING, useColors } from "@/lib/theme";
import { ActivityForm } from "./activity-form";
import { ActivityRow } from "./activity-row";
import { CarryOverCard } from "./carry-over-card";
import { NeedsYouToday } from "./needs-you-today";
import { QuickAddActivity } from "./quick-add-activity";
import { Routines } from "./routines";
import {
  useActivitiesWithWaitingSaves,
  useDeleteActivity,
  useTickActivity,
} from "./use-activity-writes";
import { useApplyRoutines, useApplyRoutinesOnOpen, useInvalidateRoutines } from "./use-routines";
import { useRefreshNeeds } from "./use-needs";
import { useDayActivities, useMe, useToday, type Activity } from "./use-today";

const LOAD_FAILED = "Could not load this day's activities. Pull down to try again.";
const TICK_FAILED = "Could not save that tick. Please try again.";
const DELETE_FAILED = "Could not delete the activity. Please try again.";

/** One day's activities, today first, and the routines that fill it; arrows step through days. */
export function TodayScreen() {
  const colors = useColors();
  const me = useMe();
  const today = useToday();
  // Days from today rather than a date, so the screen moves on by itself after midnight.
  const [dayOffset, setDayOffset] = useState(0);
  const date = today ? addDays(today, dayOffset) : undefined;
  const activities = useDayActivities(date);
  const categories = useCategoriesById();
  const applyRoutines = useApplyRoutines();
  const invalidateRoutines = useInvalidateRoutines();
  const refreshNeeds = useRefreshNeeds();
  useApplyRoutinesOnOpen(date, today);
  const tick = useTickActivity();
  const deleteActivity = useDeleteActivity();
  const [isAdding, setIsAdding] = useState(false);
  const [editing, setEditing] = useState<Activity | undefined>();
  const shown = useActivitiesWithWaitingSaves(date, activities.data);
  const items = shown ?? [];
  const doneCount = items.filter((activity) => activity.isDone).length;
  const error = me.error ?? activities.error;
  const isRefreshing = me.isRefetching || activities.isRefetching;

  const showDay = (offset: number) => {
    // A half-typed activity belongs to the day it was started on.
    setIsAdding(false);
    setEditing(undefined);
    setDayOffset(offset);
  };

  const refresh = () => {
    void me.refetch();
    void activities.refetch();
    void invalidateRoutines();
    void refreshNeeds();
    if (date && today) applyRoutines.mutate({ date, today });
  };

  return (
    <SafeAreaView
      // No bottom edge: the tab bar keeps clear of it, and it grows by the keyboard's height.
      edges={["top", "left", "right"]}
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      <FlatList
        data={items}
        keyExtractor={(activity) => activity.id}
        renderItem={({ item }) => (
          <ActivityRow
            activity={item}
            category={item.categoryId === null ? undefined : categories.data?.get(item.categoryId)}
            onToggle={() => {
              void tick.tick(item, !item.isDone);
            }}
            onEdit={() => {
              setIsAdding(false);
              setEditing(item);
            }}
            onDelete={() => {
              deleteActivity.remove(item);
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
            {today && dayOffset === 0 ? (
              <>
                <CarryOverCard today={today} />
                <WeeklyReview today={today} />
                <NeedsYouToday today={today} />
              </>
            ) : null}
            {date && editing ? (
              <ActivityForm
                // A new form per activity, so its fields start from that activity.
                key={editing.id}
                date={date}
                activity={editing}
                onClose={() => {
                  setEditing(undefined);
                }}
              />
            ) : null}
            {date && isAdding ? (
              <ActivityForm
                date={date}
                onClose={() => {
                  setIsAdding(false);
                }}
              />
            ) : null}
            {date && !isAdding && !editing ? (
              <>
                {/* The key clears a half-typed title when the day changes. */}
                <QuickAddActivity key={date} date={date} />
                <TextButton
                  label="Add with details"
                  onPress={() => {
                    setIsAdding(true);
                  }}
                />
              </>
            ) : null}
            {deleteActivity.isError ? (
              <Notice message={requestErrorMessage(deleteActivity.error, DELETE_FAILED)} />
            ) : null}
            {tick.isError ? (
              <Notice message={requestErrorMessage(tick.error, TICK_FAILED)} />
            ) : null}
          </View>
        }
        ListFooterComponent={date && today ? <Routines day={{ date, today }} /> : undefined}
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
  header: { gap: SPACING.sm, marginBottom: SPACING.md },
  title: { fontSize: 28, fontWeight: "700" },
  progress: { fontSize: 16, fontWeight: "600", marginTop: SPACING.sm },
});
