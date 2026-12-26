import { Animated, StyleSheet, Text, View } from "react-native";
import { confirmDelete } from "@/components/entry-actions";
import { Notice } from "@/components/notice";
import { TextButton } from "@/components/text-button";
import { type CalendarDate, formatDayMonth } from "@/lib/dates";
import { type Colors, SPACING, useColors } from "@/lib/theme";
import { useGrowth } from "@/lib/use-growth";
import { STATUS_LABELS } from "./plan-status";
import { describeTiming } from "./plan-timing";
import { barGeometry, elapsedFraction, percentOf, type TimelineWindow } from "./timeline";
import type { Plan, PlanStatus } from "./types";

const PERCENT = 100;

const STATUS_COLORS: Record<PlanStatus, keyof Colors> = {
  IN_PROGRESS: "chartPrimary",
  UPCOMING: "planUpcoming",
  OVERDUE: "danger",
  DONE: "planDone",
};

/** The plan's days on the shared axis; one in progress is filled up to today. Decorative. */
function PlanBar({
  plan,
  today,
  window,
}: Readonly<{ plan: Plan; today: CalendarDate; window: TimelineWindow }>) {
  const colors = useColors();
  const growth = useGrowth(`${window.start}-${window.end}`);
  const { left, width } = barGeometry(plan, window);
  const color = colors[STATUS_COLORS[plan.status]];
  const filled = plan.status === "IN_PROGRESS" ? elapsedFraction(plan, today) : 1;
  return (
    <View importantForAccessibility="no-hide-descendants" style={styles.track}>
      <Animated.View
        style={[
          styles.bar,
          { left: `${left}%`, width: `${width}%`, transform: [{ scaleX: growth }] },
        ]}
      >
        <View style={[StyleSheet.absoluteFill, styles.ahead, { backgroundColor: color }]} />
        <View style={[styles.filled, { width: `${filled * PERCENT}%`, backgroundColor: color }]} />
      </Animated.View>
      <View
        style={[
          styles.today,
          { left: `${percentOf(today, window)}%`, backgroundColor: colors.highlight },
        ]}
      />
    </View>
  );
}

interface PlanRowProps {
  plan: Plan;
  today: CalendarDate;
  window: TimelineWindow;
  /** Why the last change to it failed. */
  failure: string | undefined;
  onSetCompleted: (isCompleted: boolean) => void;
  onEdit: () => void;
  onDelete: () => void;
}

/** One plan: its bar on the timeline, where it stands, and what can be done with it. */
export function PlanRow(props: Readonly<PlanRowProps>) {
  const { plan, today, window, failure, onSetCompleted, onEdit, onDelete } = props;
  const colors = useColors();
  const isDone = plan.status === "DONE";
  const currentYear = today.slice(0, 4);
  const start = formatDayMonth(plan.startDate, currentYear);
  const end = formatDayMonth(plan.endDate, currentYear);
  return (
    <View style={[styles.row, { borderColor: colors.border }]}>
      <Text style={[styles.title, { color: colors.ink }]}>{plan.title}</Text>
      <PlanBar plan={plan} today={today} window={window} />
      <View style={styles.status}>
        <View style={[styles.dot, { backgroundColor: colors[STATUS_COLORS[plan.status]] }]} />
        <Text style={[styles.statusText, { color: colors.ink }]}>
          {/* "Done · Completed" would say it twice. */}
          {isDone
            ? STATUS_LABELS.DONE
            : `${STATUS_LABELS[plan.status]} · ${describeTiming(plan, today)}`}
        </Text>
      </View>
      <Text style={{ color: colors.inkMuted }}>
        {start} – {end}
      </Text>
      {plan.description ? <Text style={{ color: colors.ink }}>{plan.description}</Text> : null}
      {failure ? <Notice message={failure} /> : null}
      <View style={styles.actions}>
        <TextButton
          label={isDone ? "Reopen" : "Complete"}
          accessibilityLabel={`${isDone ? "Reopen" : "Complete"} ${plan.title}`}
          onPress={() => {
            onSetCompleted(!isDone);
          }}
        />
        <TextButton label="Edit" accessibilityLabel={`Edit ${plan.title}`} onPress={onEdit} />
        <TextButton
          label="Delete"
          accessibilityLabel={`Delete ${plan.title}`}
          tone="danger"
          onPress={() => {
            confirmDelete(`Delete ${plan.title}?`, "This cannot be undone.", onDelete);
          }}
        />
      </View>
    </View>
  );
}

const BAR_HEIGHT = 12;

const styles = StyleSheet.create({
  row: { gap: SPACING.xs, paddingTop: SPACING.md, borderTopWidth: StyleSheet.hairlineWidth },
  title: { fontSize: 16, fontWeight: "600" },
  track: { height: BAR_HEIGHT + SPACING.sm, justifyContent: "center" },
  bar: {
    position: "absolute",
    height: BAR_HEIGHT,
    borderRadius: BAR_HEIGHT / 2,
    overflow: "hidden",
    transformOrigin: "left",
  },
  ahead: { opacity: 0.25 },
  filled: { height: "100%", borderRadius: BAR_HEIGHT / 2 },
  today: { position: "absolute", top: 0, bottom: 0, width: 2 },
  status: { flexDirection: "row", alignItems: "center", gap: SPACING.sm },
  dot: { width: 8, height: 8, borderRadius: 4 },
  statusText: { flex: 1, fontSize: 15, fontWeight: "600" },
  // Lines the first button's text up with the text above it.
  actions: { flexDirection: "row", flexWrap: "wrap", marginLeft: -SPACING.sm },
});
