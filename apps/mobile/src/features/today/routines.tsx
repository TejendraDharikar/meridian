import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Button } from "@/components/button";
import { Heading } from "@/components/heading";
import { Notice } from "@/components/notice";
import { TextButton } from "@/components/text-button";
import { useCategoriesById } from "@/features/money/use-money";
import { requestErrorMessage } from "@/lib/problem";
import { SPACING, useColors } from "@/lib/theme";
import { RoutineCard } from "./routine-card";
import { RoutineForm } from "./routine-form";
import { useRoutines, type Routine, type ShownDay } from "./use-routines";

const LOAD_FAILED = "Could not load your routines. Pull down to try again.";
const NO_ROUTINES =
  "No routines yet. Add the things you do most days once, and they appear each day.";

/** "2 routines · 1 paused". */
function describeCount(routines: readonly Routine[]): string {
  const total = `${String(routines.length)} ${routines.length === 1 ? "routine" : "routines"}`;
  const pausedCount = routines.filter(({ isPaused }) => isPaused).length;
  return pausedCount === 0 ? total : `${total} · ${String(pausedCount)} paused`;
}

function RoutineList({ routines, day }: Readonly<{ routines: readonly Routine[]; day: ShownDay }>) {
  const categories = useCategoriesById();
  return routines.map((routine) => (
    <RoutineCard
      key={routine.id}
      routine={routine}
      categoryName={routine.categoryId ? categories.data?.get(routine.categoryId)?.name : undefined}
      day={day}
    />
  ));
}

/** The routines folded into one line until shown, since they are set up once and rarely edited. */
function FoldedRoutines(props: Readonly<{ routines: readonly Routine[]; day: ShownDay }>) {
  const colors = useColors();
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <View style={styles.fold}>
        <Text style={[styles.count, { color: colors.ink }]}>{describeCount(props.routines)}</Text>
        <TextButton
          label={isOpen ? "Hide" : "Show"}
          accessibilityLabel={isOpen ? "Hide routines" : "Show routines"}
          onPress={() => {
            setIsOpen(!isOpen);
          }}
        />
      </View>
      {isOpen ? <RoutineList {...props} /> : null}
    </>
  );
}

/** Activities that come back on chosen days, such as a morning run. */
export function Routines({ day }: Readonly<{ day: ShownDay }>) {
  const colors = useColors();
  const { data: routines, error } = useRoutines();
  const [isAdding, setIsAdding] = useState(false);
  return (
    <View style={styles.section}>
      <Heading>Routines</Heading>
      {error ? <Notice message={requestErrorMessage(error, LOAD_FAILED)} /> : null}
      {routines?.length === 0 && !isAdding ? (
        <Text style={{ color: colors.inkMuted }}>{NO_ROUTINES}</Text>
      ) : null}
      {routines && routines.length > 0 ? <FoldedRoutines routines={routines} day={day} /> : null}
      {isAdding ? (
        <RoutineForm
          day={day}
          onClose={() => {
            setIsAdding(false);
          }}
        />
      ) : (
        <Button
          label="Add routine"
          variant="secondary"
          onPress={() => {
            setIsAdding(true);
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: SPACING.sm, marginTop: SPACING.lg },
  fold: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  count: { flexShrink: 1, fontSize: 16, fontWeight: "600" },
});
