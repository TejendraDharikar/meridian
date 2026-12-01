/** The `email` query parameter as a string, or empty when it is missing or repeated. */
export function readEmailParam(params: Record<string, string | string[] | undefined>): string {
  const { email } = params;
  return typeof email === "string" ? email : "";
}
