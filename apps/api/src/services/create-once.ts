import { ConflictError } from "../errors/app-errors.js";

/** A create's result: `isNew` is false when a retry found the entry already saved. */
export interface CreateResult<T> {
  record: T;
  isNew: boolean;
}

export interface CreateOnceSteps<T> {
  /** This user's saved entry with the ID, or null. Deleted entries count as not saved. */
  findSaved: (id: string) => Promise<T | null>;
  /** Saves with a server-made ID. */
  create: () => Promise<T>;
  /** Saves with the device's ID; undefined when the ID is already taken. */
  createWithId: (id: string) => Promise<T | undefined>;
}

function clientIdTaken(): ConflictError {
  return new ConflictError("This ID belongs to another entry or to one that was deleted.");
}

/**
 * Creates an entry at most once per device-made ID (ADR 0025), so a save retried after a lost
 * answer returns the saved entry instead of a duplicate. The first save wins: a retry's body is
 * not compared, because edits go through PATCH. Looking first means a retry still succeeds when
 * its body would no longer pass validation, for example after its category was deleted.
 */
export async function createOnce<T>(
  clientId: string | undefined,
  steps: CreateOnceSteps<T>,
): Promise<CreateResult<T>> {
  if (clientId === undefined) return { record: await steps.create(), isNew: true };

  const saved = await steps.findSaved(clientId);
  if (saved) return { record: saved, isNew: false };

  const created = await steps.createWithId(clientId);
  if (created) return { record: created, isNew: true };

  // Taken between the two steps: by a simultaneous retry of this save, or by an entry this user
  // cannot see (another account's, or a deleted transaction, which a retry must not revive).
  const winner = await steps.findSaved(clientId);
  if (winner) return { record: winner, isNew: false };
  throw clientIdTaken();
}
