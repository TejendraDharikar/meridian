import { useQueryClient } from "@tanstack/react-query";
import { useFocusEffect } from "expo-router";
import { useCallback } from "react";
import { InsightsScreen } from "@/features/insights/insights-screen";
import { INSIGHTS_KEY } from "@/features/insights/use-insights";

/**
 * Insights sums up the other screens, and they stay open in the background, so it is refreshed each
 * time it is opened instead of every screen having to know about it.
 */
export default function InsightsRoute() {
  const queryClient = useQueryClient();
  useFocusEffect(
    useCallback(() => {
      void queryClient.invalidateQueries({ queryKey: INSIGHTS_KEY });
    }, [queryClient]),
  );
  return <InsightsScreen />;
}
