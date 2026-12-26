import type { SecureStorage, Session } from "@/lib/session";

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

/** A session that is still valid, with tokens named so tests can tell them apart. */
export function makeSession(name = "first", overrides: Partial<Session> = {}): Session {
  return {
    accessToken: `access-${name}`,
    accessTokenExpiresAt: new Date(Date.now() + ONE_DAY_MS).toISOString(),
    refreshToken: `refresh-${name}`,
    refreshTokenExpiresAt: new Date(Date.now() + 30 * ONE_DAY_MS).toISOString(),
    ...overrides,
  };
}

/** Secure storage kept in a Map, standing in for the phone's Keychain or Keystore. */
export function createFakeSecureStorage(initial: Record<string, string> = {}) {
  const items = new Map(Object.entries(initial));
  const storage: SecureStorage = {
    getItemAsync: (key) => Promise.resolve(items.get(key) ?? null),
    setItemAsync: (key, value) => {
      items.set(key, value);
      return Promise.resolve();
    },
    deleteItemAsync: (key) => {
      items.delete(key);
      return Promise.resolve();
    },
  };
  return { storage, items };
}
