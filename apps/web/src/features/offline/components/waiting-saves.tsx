"use client";

import { useIsOffline } from "@/lib/use-is-offline";
import { useRefusedSaves, useWaitingSaveCount } from "../use-waiting-saves";

function changes(count: number): string {
  return count === 1 ? "1 change" : `${count} changes`;
}

/** How many of Today's and Money's changes are still on their way to the server (ADR 0025). */
function WaitingSavesStatus() {
  const count = useWaitingSaveCount();
  const isOffline = useIsOffline();
  if (count === 0) return null;
  return (
    <p role="status" className="rounded-xl bg-ink/5 px-4 py-3 text-sm font-medium">
      {isOffline
        ? `${changes(count)} waiting to send. They'll go when you're back online.`
        : `Sending ${changes(count)}…`}
    </p>
  );
}

/** Changes made offline that the server refused once they were sent, each until dismissed. */
function RefusedSavesAlert() {
  const { refused, dismiss } = useRefusedSaves();
  if (refused.length === 0) return null;
  return (
    <div role="alert" className="rounded-xl bg-danger/10 px-4 py-3 text-sm font-medium text-danger">
      <p>
        {refused.length === 1
          ? "A change you made offline couldn't be saved:"
          : `${refused.length} changes you made offline couldn't be saved:`}
      </p>
      <ul className="mt-2 flex flex-col gap-2">
        {refused.map((save) => (
          <li key={save.mutationId} className="flex items-start justify-between gap-3">
            <span>
              {save.screen}: {save.reason}
            </span>
            <button
              type="button"
              className="shrink-0 rounded-lg px-2 font-semibold underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent"
              aria-label={`Dismiss: ${save.screen}: ${save.reason}`}
              onClick={() => {
                dismiss(save.mutationId);
              }}
            >
              Dismiss
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Where Today's and Money's waiting changes stand, shown on every signed-in page. */
export function WaitingSaves() {
  return (
    <>
      <WaitingSavesStatus />
      <RefusedSavesAlert />
    </>
  );
}
