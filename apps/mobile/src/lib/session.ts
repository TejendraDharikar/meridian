import type { components } from "@meridian/contract";
import * as SecureStore from "expo-secure-store";
import { z } from "zod";

export type Session = components["schemas"]["Session"];

/** The part of expo-secure-store the session needs, so tests can pass a fake. */
export type SecureStorage = Pick<
  typeof SecureStore,
  "getItemAsync" | "setItemAsync" | "deleteItemAsync"
>;

const SESSION_KEY = "meridian.session";

export const sessionSchema = z.object({
  accessToken: z.string().min(1),
  accessTokenExpiresAt: z.iso.datetime({ offset: true }),
  refreshToken: z.string().min(1),
  refreshTokenExpiresAt: z.iso.datetime({ offset: true }),
});

/**
 * The signed-in session: kept in the phone's secure storage (Keychain or Keystore, ADR 0026) and in
 * memory, so each request can add its token without a slow storage read. Screens subscribe to
 * learn when it starts or ends.
 */
export interface SessionKeeper {
  /** Reads the stored session once, at start-up. A broken or expired copy is deleted. */
  load: () => Promise<Session | undefined>;
  current: () => Session | undefined;
  save: (session: Session) => Promise<void>;
  clear: () => Promise<void>;
  subscribe: (listener: () => void) => () => void;
}

function readStoredSession(stored: string | null, now: Date): Session | undefined {
  if (stored === null) return undefined;
  try {
    const parsed = sessionSchema.safeParse(JSON.parse(stored));
    if (!parsed.success) return undefined;
    // Past this, the server refuses the refresh token, so the copy is of no use.
    return new Date(parsed.data.refreshTokenExpiresAt) > now ? parsed.data : undefined;
  } catch {
    return undefined;
  }
}

export function createSessionKeeper(
  storage: SecureStorage = SecureStore,
  now: () => Date = () => new Date(),
): SessionKeeper {
  let session: Session | undefined;
  const listeners = new Set<() => void>();

  const change = (next: Session | undefined) => {
    session = next;
    for (const listener of listeners) listener();
  };

  return {
    async load() {
      const stored = await storage.getItemAsync(SESSION_KEY);
      const loaded = readStoredSession(stored, now());
      if (stored !== null && !loaded) await storage.deleteItemAsync(SESSION_KEY);
      change(loaded);
      return loaded;
    },
    current: () => session,
    async save(next) {
      await storage.setItemAsync(SESSION_KEY, JSON.stringify(next));
      change(next);
    },
    async clear() {
      change(undefined);
      await storage.deleteItemAsync(SESSION_KEY);
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
