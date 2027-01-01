import { useRouter } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { Card } from "@/components/card";
import { Heading } from "@/components/heading";
import { TextButton } from "@/components/text-button";
import { useIsMoneyLocked } from "@/features/money-lock/use-money-lock";
import type { CalendarDate } from "@/lib/dates";
import { SPACING, useColors } from "@/lib/theme";
import { periodTitle } from "./periods";
import { LAST_WEEK } from "./routes";
import { useClosedReview } from "./use-closed-review";
import { useInsights } from "./use-insights";
import { reviewedWeek, reviewSentences } from "./weekly-review";
import { withoutMoney } from "./without-money";

interface ReviewCardProps {
  week: CalendarDate;
  today: CalendarDate;
}

function ReviewCard({ week, today, onClose }: Readonly<ReviewCardProps & { onClose: () => void }>) {
  const colors = useColors();
  const router = useRouter();
  const { data } = useInsights("WEEK", week);
  const isMoneyLocked = useIsMoneyLocked();
  const insights = data && isMoneyLocked ? withoutMoney(data) : data;
  // An extra, so it stays away while loading and when it cannot load.
  const sentences = insights ? reviewSentences(insights) : [];
  if (sentences.length === 0) return null;

  return (
    <Card>
      <Heading size="card">Your week</Heading>
      <Text style={{ color: colors.inkMuted }}>{periodTitle("WEEK", week, today)}</Text>
      {sentences.map((sentence) => (
        <Text key={sentence} style={[styles.sentence, { color: colors.ink }]}>
          {sentence}
        </Text>
      ))}
      <View style={styles.actions}>
        <TextButton
          label="See the charts"
          onPress={() => {
            // With More under it, so that going back from Insights leads there.
            router.push(
              { pathname: "/more/insights", params: { week: LAST_WEEK } },
              { withAnchor: true },
            );
          }}
        />
        <TextButton label="Close" accessibilityLabel="Close your week" onPress={onClose} />
      </View>
    </Card>
  );
}

function OpenReview(props: Readonly<ReviewCardProps>) {
  const { isClosed, close } = useClosedReview(props.week);
  return isClosed ? null : <ReviewCard {...props} onClose={close} />;
}

/** Last week in a few sentences, from Monday to Wednesday until it is closed (ADR 0037). */
export function WeeklyReview({ today }: Readonly<{ today: CalendarDate }>) {
  const week = reviewedWeek(today);
  return week === null ? null : <OpenReview week={week} today={today} />;
}

const styles = StyleSheet.create({
  sentence: { fontSize: 16 },
  actions: { flexDirection: "row", marginLeft: -SPACING.sm },
});
