import { WarningNote } from "@/components/ui/warning-note";
import { getProblemMessage, isTooManyRequests } from "@/lib/problem";

const FALLBACK_MESSAGE = "Too many attempts. Please wait a few minutes and try again.";

/** The rate limit message under the form's last field; renders nothing for other errors. */
export function TooManyAttemptsNote({ error }: Readonly<{ error: unknown }>) {
  if (!isTooManyRequests(error)) return null;
  return <WarningNote>{getProblemMessage(error, FALLBACK_MESSAGE)}</WarningNote>;
}
