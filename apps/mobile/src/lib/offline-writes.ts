import { type Mutation, type MutationOptions, onlineManager } from "@tanstack/react-query";

/**
 * Saves that can wait for a connection (ADR 0028, after the website's ADR 0025). Offline they pause
 * instead of failing, are kept on the phone with the saved data, and are sent one at a time, in
 * the order they were made, once the connection returns. Copied from the website's
 * lib/offline-writes.ts, with the mobile API client.
 */

/** First part of every waiting save's mutation key, so they can be found in the mutation cache. */
export const OFFLINE_WRITE_KEY = "offline-write";

/** Saves in one scope run one at a time, so "add, then tick" reaches the server in that order. */
const OFFLINE_WRITE_SCOPE = { id: OFFLINE_WRITE_KEY };

/** A dropped connection is retried a few times before the save fails; the server's "no" is not. */
const MAX_NETWORK_RETRIES = 3;

/**
 * How long a finished save stays in memory. A refused one is shown until dismissed, so it must
 * outlast the default 5 minutes for someone who put the phone away. Successful ones are tiny.
 */
const FINISHED_SAVE_KEPT_MS = 24 * 60 * 60 * 1000;

const HTTP_NOT_FOUND = 404;

/** Variables every waiting save carries, so the app can tell queued saves from live ones. */
export interface OfflineWriteVariables {
  /**
   * True when the save was made offline and queued. Its form had closed by the time the server
   * answered, so a refusal is shown in the screen-wide notice instead.
   */
  queuedWhileOffline?: boolean;
}

type OfflineWriteKey = readonly [typeof OFFLINE_WRITE_KEY, string];

function offlineWriteKey(name: string): OfflineWriteKey {
  return [OFFLINE_WRITE_KEY, name];
}

/** fetch and the request timeout reject with a TypeError when no answer arrived. */
function isNetworkError(error: unknown): boolean {
  return error instanceof TypeError;
}

/**
 * A delete answered "not found" did what was asked. It happens when a delete is sent again after
 * a restart because the first answer never arrived (see keepSendsWaiting in saved-data.ts).
 */
export function isAlreadyGone(response: Response): boolean {
  return response.status === HTTP_NOT_FOUND;
}

/** A dropped connection is worth retrying; the server's answer would only be the same again. */
export function shouldRetryOfflineWrite(failureCount: number, error: unknown): boolean {
  return isNetworkError(error) && failureCount < MAX_NETWORK_RETRIES;
}

export interface OfflineWriteDefinition<Variables extends OfflineWriteVariables, Data> {
  name: string;
  send: (variables: Variables) => Promise<Data>;
  /** Refetches what the save changed. Runs whether the server accepted or refused it. */
  refresh: (variables: Variables) => Promise<unknown>;
}

/**
 * The options for one kind of waiting save. Hooks use them directly, and the app registers them
 * as mutation defaults so saves restored after a restart still know how to send themselves.
 */
export function offlineWriteOptions<Variables extends OfflineWriteVariables, Data>({
  name,
  send,
  refresh,
}: OfflineWriteDefinition<Variables, Data>): MutationOptions<Data, Error, Variables> {
  return {
    mutationKey: offlineWriteKey(name),
    mutationFn: send,
    networkMode: "online",
    scope: OFFLINE_WRITE_SCOPE,
    retry: shouldRetryOfflineWrite,
    gcTime: FINISHED_SAVE_KEPT_MS,
    // Awaited, so the save counts as waiting until the refreshed data holds it: the screen never
    // shows a gap between the two.
    onSettled: (_data, _error, variables) => refresh(variables),
  };
}

export function isOfflineWrite(mutation: Mutation): boolean {
  return mutation.options.mutationKey?.[0] === OFFLINE_WRITE_KEY;
}

/** Whether a save was queued offline (see `OfflineWriteVariables`). */
export function wasQueuedWhileOffline(variables: unknown): boolean {
  return (
    typeof variables === "object" &&
    variables !== null &&
    Reflect.get(variables, "queuedWhileOffline") === true
  );
}

/** The parts of a mutation hook that `sendOrQueue` needs. */
interface MutationHandle<Variables> {
  mutate: (
    variables: Variables,
    callbacks: { onSuccess?: () => void; onError?: (error: unknown) => void },
  ) => void;
  reset: () => void;
}

export interface SendOrQueueCallbacks {
  /** Saved, or queued to be sent later: either way the form can close. */
  onDone?: () => void;
  /** The server refused a live save; the form shows why. */
  onError?: (error: unknown) => void;
}

/**
 * Sends a save now, or, offline, queues it and lets the form move on at once. A queued save is
 * detached from the form (`reset`), so the form does not stay busy, and a later refusal shows in
 * the screen-wide notice rather than in a form that has closed.
 */
export function sendOrQueue<Variables extends OfflineWriteVariables>(
  mutation: MutationHandle<Variables>,
  variables: Variables,
  { onDone, onError }: SendOrQueueCallbacks = {},
): void {
  if (onlineManager.isOnline()) {
    mutation.mutate(variables, { onSuccess: onDone, onError });
    return;
  }
  mutation.mutate({ ...variables, queuedWhileOffline: true }, {});
  mutation.reset();
  onDone?.();
}
