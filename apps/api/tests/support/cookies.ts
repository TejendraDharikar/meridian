import type { Response } from "supertest";

export interface ParsedCookie {
  name: string;
  value: string;
  attributes: Map<string, string>;
}

/** Parses the Set-Cookie headers of a response, keyed by cookie name. */
export function parseSetCookies(response: Response): Map<string, ParsedCookie> {
  const header: unknown = response.headers["set-cookie"];
  const lines = Array.isArray(header) ? header.filter((line) => typeof line === "string") : [];
  const cookies = new Map<string, ParsedCookie>();
  for (const line of lines) {
    const [pair = "", ...attributeParts] = line.split(";").map((part) => part.trim());
    const separator = pair.indexOf("=");
    const name = pair.slice(0, separator);
    const attributes = new Map<string, string>();
    for (const part of attributeParts) {
      const [key = "", value = "true"] = part.split("=");
      attributes.set(key.toLowerCase(), value);
    }
    cookies.set(name, { name, value: decodeURIComponent(pair.slice(separator + 1)), attributes });
  }
  return cookies;
}

/** Value of one cookie, failing the test if the response did not set it. */
export function requireCookie(response: Response, name: string): string {
  const cookie = parseSetCookies(response).get(name);
  if (!cookie?.value) throw new Error(`Expected Set-Cookie for ${name}`);
  return cookie.value;
}
