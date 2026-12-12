import { useMutation, useQueryClient } from "@tanstack/react-query";
import { dataOrThrow } from "@/lib/api-result";
import type { CalendarDate } from "@/lib/dates";
import { useServices } from "@/lib/services";
import { dayActivitiesKey, type Activity } from "./use-today";

interface SetDoneVariables {
  activity: Activity;
  isDone: boolean;
}

/**
 * Ticks an activity done or not done. The tick shows at once; if the save fails, only that
 * activity's tick goes back, so a failure never undoes other ticks made meanwhile.
 */
export function useSetActivityDone(date: CalendarDate | undefined) {
  const { api } = useServices();
  const queryClient = useQueryClient();
  const queryKey = dayActivitiesKey(date);

  const showDone = (id: string, isDone: boolean) => {
    queryClient.setQueryData<Activity[]>(queryKey, (activities) =>
      activities?.map((activity) => (activity.id === id ? { ...activity, isDone } : activity)),
    );
  };

  return useMutation({
    mutationFn: async ({ activity, isDone }: SetDoneVariables) =>
      dataOrThrow(
        await api.PATCH("/v1/activities/{activityId}", {
          params: { path: { activityId: activity.id } },
          body: { isDone },
        }),
      ),
    onMutate: async ({ activity, isDone }) => {
      // A load already on its way would overwrite the new tick with the old one.
      await queryClient.cancelQueries({ queryKey });
      showDone(activity.id, isDone);
    },
    onError: (_error, { activity, isDone }) => {
      showDone(activity.id, !isDone);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  });
}
