import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Page not found · Meridian" };

/** Any address that is not a page. Signed-out visitors are sent on to log in from /today. */
export default function NotFound() {
  return (
    <main className="mx-auto max-w-md px-4 py-12">
      <section className="flex flex-col items-start gap-4 rounded-3xl bg-surface p-6 shadow-sm">
        <h1 className="font-display text-3xl font-bold">Page not found</h1>
        <p className="text-ink/75">There is nothing at this address. It may have moved.</p>
        <Link
          href="/today"
          className="inline-flex min-h-11 items-center rounded-full bg-accent px-5 font-semibold text-on-accent hover:bg-accent-strong focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          Go to Today
        </Link>
      </section>
    </main>
  );
}
