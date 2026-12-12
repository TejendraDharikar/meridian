import { useState } from "react";
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/button";
import { Notice } from "@/components/notice";
import { useLogout } from "@/features/auth/use-auth";
import { formatMinutes } from "@/lib/dates";
import { getProblemMessage, requestErrorMessage } from "@/lib/problem";
import { MIN_TOUCH_SIZE, RADIUS, SPACING, useColors } from "@/lib/theme";
import { AddActivityForm } from "./add-activity-form";
import { useSetActivityDone } from "./use-activity-writes";
import { useDayActivities, useMe, useToday, type Activity } from "./use-today";

const LOAD_FAILED = "Could not load today's activities. Pull down to try again.";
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

export function TodayScreen() {
  const colors = useColors();
  const me = useMe();
  const today = useToday();
  const activities = useDayActivities(today);
  const setDone = useSetActivityDone(today);
  const [isAdding, setIsAdding] = useState(false);
  const logout = useLogout();
  const items = activities.data ?? [];
  const doneCount = items.filter((activity) => activity.isDone).length;
  const error = me.error ?? activities.error;
  const isRefreshing = me.isRefetching || activities.isRefetching;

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
              setDone.mutate({ activity, isDone: !activity.isDone });
            }}
          />
        )}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={refresh} />}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text accessibilityRole="header" style={[styles.title, { color: colors.ink }]}>
              Today
            </Text>
            {me.data ? (
              <Text style={{ color: colors.inkMuted }}>Hello, {me.data.displayName}</Text>
            ) : null}
            {activities.data && items.length > 0 ? (
              <Text style={[styles.progress, { color: colors.ink }]}>
                {doneCount} of {items.length} done
              </Text>
            ) : null}
            {error ? <Notice message={getProblemMessage(error, LOAD_FAILED)} /> : null}
            {today && isAdding ? (
              <AddActivityForm
                date={today}
                onClose={() => {
                  setIsAdding(false);
                }}
              />
            ) : null}
            {today && !isAdding ? (
              <Button
                label="Add activity"
                onPress={() => {
                  setIsAdding(true);
                }}
              />
            ) : null}
            {setDone.isError ? (
              <Notice message={requestErrorMessage(setDone.error, TICK_FAILED)} />
            ) : null}
          </View>
        }
        ListEmptyComponent={
          error && !activities.data ? undefined : (
            <Text style={{ color: colors.inkMuted }}>
              {activities.data ? "Nothing planned for this day yet." : "Loading…"}
            </Text>
          )
        }
        ListFooterComponent={
          <View style={styles.footer}>
            <Button
              label="Log out"
              pendingLabel="Logging out…"
              variant="secondary"
              isPending={logout.isPending}
              onPress={() => {
                logout.mutate();
              }}
            />
          </View>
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
  footer: { marginTop: SPACING.lg },
});
