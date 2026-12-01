export interface Mailbox {
  name?: string | undefined;
  email: string;
}

const NAME_AND_ADDRESS = /^\s*"?([^"<]*?)"?\s*<([^<>\s]+@[^<>\s]+)>\s*$/;
const BARE_ADDRESS = /^\s*([^<>\s]+@[^<>\s]+)\s*$/;

/**
 * Reads `Meridian <no-reply@example.com>` or a bare `no-reply@example.com` into its parts, for
 * APIs that take the name and address separately. Throws on anything else, at startup.
 */
export function parseMailbox(value: string): Mailbox {
  const named = NAME_AND_ADDRESS.exec(value);
  if (named?.[2]) {
    const name = named[1]?.trim() ?? "";
    // `<a@b.c>` with an empty name means no name, not a blank one.
    return { name: name === "" ? undefined : name, email: named[2] };
  }
  const bare = BARE_ADDRESS.exec(value);
  if (bare?.[1]) return { email: bare[1] };
  throw new Error(`Not an email address or "Name <address>": ${value}`);
}
