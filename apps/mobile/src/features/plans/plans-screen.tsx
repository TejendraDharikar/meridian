import { useMemo, useState } from "react";
import { KeyboardAvoidingView, RefreshControl, ScrollView, StyleSheet, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/button";
import { Card } from "@/components/card";
import { ChoiceGroup } from "@/components/choice-group";
import { Notice } from "@/components/notice";
import { OfflineNotice } from "@/components/offline-notice";
import { useMe, useToday } from "@/features/today/use-today";
import type { CalendarDate } from "@/lib/dates";
import { requestErrorMessage } from "@/lib/problem";
import { SPACING, useColors } from "@/lib/theme";
import { PlanForm } from "./plan-form";
import { PlanRow } from "./plan-row";
import { derivePlanStatus, STATUS_LABELS, STATUS_ORDER } from "./plan-status";
import { computeTimelineWindow } from "./timeline";
import { TimelineAxis } from "./timeline-axis";
import type { Plan, PlanStatus } from "./types";
import { useCompletePlan, useDeletePlan, usePlans } from "./use-plans";

const LOAD_FAILED = "Could not load your plans. Pull down to try again.";
const COMPLETE_FAILED = "Could not change the plan. Please try again.";
const DELETE_FAILED = "Could not delete the plan. Please try again.";

type PlanFilter = "ALL" | PlanStatus;

/** The status depends on the day, so it is worked out here: saved plans may be from yesterday. */
function withCurrentStatus(plans: readonly Plan[], today: CalendarDate): Plan[] {
  return plans.map((plan) => ({
    ...plan,
    status: derivePlanStatus(plan, plan.completedAt !== null, today),
  }));
}

function filterChoices(plans: readonly Plan[]) {
  const countOf = (status: PlanStatus) => plans.filter((plan) => plan.status === status).length;
  return [
    { value: "ALL" as const, label: `All (${String(plans.length)})` },
    ...STATUS_ORDER.map((status) => ({
      value: status,
      label: `${STATUS_LABELS[status]} (${String(countOf(status))})`,
    })),
  ];
}

/** The chosen plans on one time axis that fits them all and today. */
function PlanTimeline({ plans, today }: Readonly<{ plans: readonly Plan[]; today: CalendarDate }>) {
  const completePlan = useCompletePlan();
  const deletePlan = useDeletePlan();
  const [editingId, setEditingId] = useState<string>();
  const window = computeTimelineWindow([...plans], today);
  /** Why the last change to this plan failed. Shown on the plan, where the user is looking. */
  const failureOf = (planId: string) => {
    if (completePlan.isError && completePlan.variables.planId === planId)
      return requestErrorMessage(completePlan.error, COMPLETE_FAILED);
    if (deletePlan.isError && deletePlan.variables === planId)
      return requestErrorMessage(deletePlan.error, DELETE_FAILED);
    return undefined;
  };
  return (
    <>
      {plans.length > 0 ? (
        <Card>
          <TimelineAxis window={window} today={today} />
          {plans.map((plan) =>
            plan.id === editingId ? (
              <PlanForm
                key={plan.id}
                plan={plan}
                today={today}
                onClose={() => {
                  setEditingId(undefined);
                }}
              />
            ) : (
              <PlanRow
                key={plan.id}
                plan={plan}
                today={today}
                window={window}
                failure={failureOf(plan.id)}
                onSetCompleted={(isCompleted) => {
                  completePlan.mutate({ planId: plan.id, isCompleted });
                }}
                onEdit={() => {
                  setEditingId(plan.id);
                }}
                onDelete={() => {
                  deletePlan.mutate(plan.id);
                }}
              />
            ),
          )}
        </Card>
      ) : null}
    </>
  );
}

/** Plans: goals with a start and an end, on a timeline. */
export function PlansScreen() {
  const colors = useColors();
  const me = useMe();
  const today = useToday();
  const plans = usePlans();
  const [filter, setFilter] = useState<PlanFilter>("ALL");
  const [isAdding, setIsAdding] = useState(false);
  const items = useMemo(
    () => (plans.data && today ? withCurrentStatus(plans.data, today) : undefined),
    [plans.data, today],
  );
  const shown = items?.filter((plan) => filter === "ALL" || plan.status === filter) ?? [];
  const error = me.error ?? plans.error;

  return (
    <SafeAreaView
      edges={["left", "right"]}
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      <KeyboardAvoidingView behavior="padding" style={styles.screen}>
        <ScrollView
          contentContainerStyle={styles.content}
          // Without this, the first tap on a button only closes the keyboard.
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={plans.isRefetching}
              onRefresh={() => {
                void me.refetch();
                void plans.refetch();
              }}
            />
          }
        >
          <OfflineNotice />
          {error ? <Notice message={requestErrorMessage(error, LOAD_FAILED)} /> : null}
          {today && isAdding ? (
            <PlanForm
              today={today}
              onClose={() => {
                setIsAdding(false);
              }}
            />
          ) : (
            <Button
              label="New plan"
              isDisabled={today === undefined}
              onPress={() => {
                setIsAdding(true);
              }}
            />
          )}
          {items && items.length > 0 ? (
            <ChoiceGroup
              label="Show"
              choices={filterChoices(items)}
              value={filter}
              onChange={setFilter}
            />
          ) : null}
          {items && today ? <PlanTimeline plans={shown} today={today} /> : null}
          {items && shown.length === 0 ? (
            <Text style={{ color: colors.inkMuted }}>
              {items.length === 0
                ? "No plans yet. A plan is a goal with a start and an end."
                : "No plans like that."}
            </Text>
          ) : null}
          {items || error ? null : <Text style={{ color: colors.inkMuted }}>Loading…</Text>}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: SPACING.lg, gap: SPACING.md },
});
