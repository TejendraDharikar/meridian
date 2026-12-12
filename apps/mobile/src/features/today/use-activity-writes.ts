import { useMutation, useQueryClient } from "@tanstack/react-query";
import { dataOrThrow } from "@/lib/api-result";
import type { CalendarDate } from "@/lib/dates";
import { useServices } from "@/lib/services";
import type { AddActivityValues } from "./activity-form-schema";
import { dayActivitiesKey, type Activity } from "./use-today";

interface AddVariables extends AddActivityValues {
  /** Made by the form once per draft, so pressing Add again after a failure cannot add twice. */
  id: string;
}

/** The row to show while the save is on its way; the reload after it brings the saved one. */
function draftActivity({ id, title, minutes }: AddVariables, date: CalendarDate): Activity {
  const now = new Date().toISOString();
  return {
    id,
    date,
    title,
    minutes,
    categoryId: null,
    isDone: false,
    doneAt: null,
    routineId: null,
    createdAt: now,
    updatedAt: now,
  };
}

/** Adds an activity to the day. It shows at once, and goes again if the save fails. */
export function useAddActivity(date: CalendarDate) {
  const { api } = useServices();
  const queryClient = useQueryClient();
  const queryKey = dayActivitiesKey(date);

  return useMutation({
    mutationFn: async ({ id, title, minutes }: AddVariables) =>
      dataOrThrow(await api.POST("/v1/activities", { body: { id, date, title, minutes } })),
    onMutate: async (variables) => {
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData<Activity[]>(queryKey, (activities = []) => [
        ...activities.filter((activity) => activity.id !== variables.id),
        draftActivity(variables, date),
      ]);
    },
    onError: (_error, { id }) => {
      queryClient.setQueryData<Activity[]>(queryKey, (activities) =>
        activities?.filter((activity) => activity.id !== id),
      );
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  });
}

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
