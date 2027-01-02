import Link from "next/link";
import { DELETE_ACCOUNT_PATH, PRIVACY_PATH } from "../routes";

const LINKS = [
  { href: PRIVACY_PATH, label: "Privacy policy" },
  { href: DELETE_ACCOUNT_PATH, label: "Delete your account" },
] as const;

/** Links to the public information pages, for the pages people see before they log in. */
export function LegalFooter() {
  return (
    <footer className="flex flex-wrap justify-center gap-x-6 text-sm">
      {LINKS.map(({ href, label }) => (
        <Link
          key={href}
          href={href}
          className="inline-flex min-h-11 items-center text-ink/75 underline underline-offset-4 hover:text-ink focus-visible:outline-3 focus-visible:outline-accent"
        >
          {label}
        </Link>
      ))}
    </footer>
  );
}
