import { useEffect, useState } from "react";
import { z } from "zod";
import type { CalendarDate } from "@/lib/dates";
import { useServices } from "@/lib/services";

const closedReviewSchema = z.object({ week: z.string() });

/** Whether this week's review was closed on this phone. Another week's shows again. */
export function useClosedReview(week: CalendarDate) {
  const { closedReview } = useServices();
  // Undefined until the phone has answered, so a closed card never flashes up first.
  const [closedWeek, setClosedWeek] = useState<CalendarDate | null>();

  useEffect(() => {
    void closedReview.read().then((record) => {
      const saved = closedReviewSchema.safeParse(record);
      setClosedWeek(saved.success ? saved.data.week : null);
    });
  }, [closedReview]);

  return {
    isClosed: closedWeek === undefined || closedWeek === week,
    close: () => {
      setClosedWeek(week);
      void closedReview.write({ week });
    },
  };
}
