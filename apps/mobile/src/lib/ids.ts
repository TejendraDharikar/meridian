import { getRandomBytes } from "expo-crypto";
import { v7 as uuidv7 } from "uuid";

// A UUID is 16 bytes; v7 replaces the first six with the time.
const UUID_BYTES = 16;

/**
 * A new ID made on the phone, a UUID v7 as the API's ClientId asks. Sending it with a create
 * makes a retry safe: the server answers a repeated ID with what it saved the first time.
 * React Native has no `crypto.getRandomValues`, so the random bytes come from expo-crypto.
 */
export function makeClientId(): string {
  return uuidv7({ random: getRandomBytes(UUID_BYTES) });
}
