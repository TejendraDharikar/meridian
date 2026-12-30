import { useQueryClient } from "@tanstack/react-query";
import { useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback } from "react";
import { InsightsScreen } from "@/features/insights/insights-screen";
import { LAST_WEEK, type InsightsParams } from "@/features/insights/routes";
import { INSIGHTS_KEY } from "@/features/insights/use-insights";

/**
 * Insights sums up the other screens, and they stay open in the background, so it is refreshed each
 * time it is opened instead of every screen having to know about it. The weekly review opens it on
 * the week it is about.
 */
export default function InsightsRoute() {
  const queryClient = useQueryClient();
  const { week } = useLocalSearchParams<InsightsParams>();
  useFocusEffect(
    useCallback(() => {
      void queryClient.invalidateQueries({ queryKey: INSIGHTS_KEY });
    }, [queryClient]),
  );
  return <InsightsScreen weeksAgo={week === LAST_WEEK ? 1 : 0} />;
}
