import { Text } from "react-native";
import { Button } from "@/components/button";
import { Card } from "@/components/card";
import { Heading } from "@/components/heading";
import { Notice } from "@/components/notice";
import { addDays, type CalendarDate } from "@/lib/dates";
import { requestErrorMessage } from "@/lib/problem";
import { useColors } from "@/lib/theme";
import { useActivitiesWithWaitingSaves } from "./use-activity-writes";
import { useMoveUnfinished } from "./use-move-unfinished";
import { useDayActivities } from "./use-today";

const MOVE_FAILED = "Could not move them. Please try again.";

/**
 * Yesterday's unfinished activities, with one button that brings them all onto today. Shows
 * nothing when yesterday was finished, is still loading or could not load.
 */
export function CarryOverCard({ today }: Readonly<{ today: CalendarDate }>) {
  const colors = useColors();
  const yesterday = addDays(today, -1);
  const activities = useDayActivities(yesterday);
  // With the ticks still waiting on the phone, so one done offline is not offered again.
  const shown = useActivitiesWithWaitingSaves(yesterday, activities.data);
  const moveUnfinished = useMoveUnfinished();
  const unfinished = shown?.filter((activity) => !activity.isDone) ?? [];
  if (unfinished.length === 0) return null;

  return (
    <Card>
      <Heading size="card">{`${String(unfinished.length)} not done yesterday`}</Heading>
      <Text style={{ color: colors.inkMuted }}>
        {unfinished.map((activity) => activity.title).join(", ")}
      </Text>
      {moveUnfinished.isError ? (
        <Notice message={requestErrorMessage(moveUnfinished.error, MOVE_FAILED)} />
      ) : null}
      <Button
        label="Move to today"
        pendingLabel="Moving…"
        variant="secondary"
        isPending={moveUnfinished.isPending}
        onPress={() => {
          moveUnfinished.mutate({ fromDate: yesterday, toDate: today });
        }}
      />
    </Card>
  );
}
