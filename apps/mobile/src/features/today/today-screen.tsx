import { FlatList, RefreshControl, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/button";
import { Notice } from "@/components/notice";
import { useLogout } from "@/features/auth/use-auth";
import { formatMinutes } from "@/lib/dates";
import { getProblemMessage } from "@/lib/problem";
import { RADIUS, SPACING, useColors } from "@/lib/theme";
import { useDayActivities, useMe, useToday, type Activity } from "./use-today";

const LOAD_FAILED = "Could not load today's activities. Pull down to try again.";

function ActivityRow({ activity }: Readonly<{ activity: Activity }>) {
  const colors = useColors();
  const state = activity.isDone ? "done" : "not done";
  return (
    <View
      accessible
      accessibilityLabel={`${activity.title}, ${formatMinutes(activity.minutes)}, ${state}`}
      style={[styles.row, { backgroundColor: colors.surface, borderColor: colors.border }]}
    >
      <Text style={[styles.mark, { color: activity.isDone ? colors.accent : colors.inkMuted }]}>
        {activity.isDone ? "✓" : "○"}
      </Text>
      <Text style={[styles.rowTitle, { color: colors.ink }]}>{activity.title}</Text>
      {activity.minutes > 0 ? (
        <Text style={{ color: colors.inkMuted }}>{formatMinutes(activity.minutes)}</Text>
      ) : null}
    </View>
  );
}

export function TodayScreen() {
  const colors = useColors();
  const me = useMe();
  const today = useToday();
  const activities = useDayActivities(today);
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
        renderItem={({ item }) => <ActivityRow activity={item} />}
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
  },
  mark: { fontSize: 18, width: 20, textAlign: "center" },
  rowTitle: { flex: 1, fontSize: 16 },
  footer: { marginTop: SPACING.lg },
});
