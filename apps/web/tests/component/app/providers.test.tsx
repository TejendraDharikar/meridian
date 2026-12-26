import { useQuery } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Providers } from "@/app/providers";
import { SAVED_ACTIVITY_TITLE, SAVED_QUERY_KEY, saveDataOnDevice } from "@tests/support/saved-data";

interface Activity {
  title: string;
}

/** Lists activities the way a screen does, fetching them with `fetchActivities`. */
function ActivityTitles({
  fetchActivities,
}: Readonly<{ fetchActivities: () => Promise<Activity[]> }>) {
  const activities = useQuery({ queryKey: SAVED_QUERY_KEY, queryFn: fetchActivities });
  return (
    <ul>
      {activities.data?.map(({ title }) => (
        <li key={title}>{title}</li>
      ))}
    </ul>
  );
}

describe("Providers", () => {
  it("show the copy saved on the device at once, then fetch the latest data", async () => {
    // Saved a moment ago: still fresh by the cache's own rules.
    await saveDataOnDevice();
    let sendActivities: (activities: Activity[]) => void = () => undefined;
    const fetchActivities = vi.fn(
      () =>
        new Promise<Activity[]>((resolve) => {
          sendActivities = resolve;
        }),
    );

    render(
      <Providers>
        <ActivityTitles fetchActivities={fetchActivities} />
      </Providers>,
    );

    expect(await screen.findByText(SAVED_ACTIVITY_TITLE)).toBeInTheDocument();
    // The saved copy can show a moment before the request; an answer sent then would be lost.
    await waitFor(() => {
      expect(fetchActivities).toHaveBeenCalled();
    });
    sendActivities([{ title: "Morning run" }]);
    expect(await screen.findByText("Morning run")).toBeInTheDocument();
    expect(screen.queryByText(SAVED_ACTIVITY_TITLE)).not.toBeInTheDocument();
  });
});
