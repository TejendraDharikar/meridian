import Link from "next/link";
import type { ReactNode } from "react";
import { BrandMark } from "@/components/brand-mark";

const LINK_CLASSES =
  "font-semibold text-accent underline underline-offset-4 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent";

export function LegalLink({ href, children }: Readonly<{ href: string; children: ReactNode }>) {
  return (
    <Link href={href} className={LINK_CLASSES}>
      {children}
    </Link>
  );
}

export function ContactLink({ email }: Readonly<{ email: string }>) {
  return (
    <a href={`mailto:${email}`} className={LINK_CLASSES}>
      {email}
    </a>
  );
}

interface LegalSectionProps {
  id: string;
  title: string;
  children: ReactNode;
}

/** A part of the page with its own address, such as /privacy#deleting. */
export function LegalSection({ id, title, children }: Readonly<LegalSectionProps>) {
  return (
    <section id={id} aria-labelledby={`${id}-heading`} className="flex scroll-mt-6 flex-col gap-3">
      <h2 id={`${id}-heading`} className="font-display text-2xl font-bold">
        {title}
      </h2>
      {children}
    </section>
  );
}

export function LegalList({ items }: Readonly<{ items: readonly string[] }>) {
  return (
    <ul className="flex list-disc flex-col gap-1.5 pl-5">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

/** A public page of plain text, readable without an account. */
export function LegalPage({ title, children }: Readonly<{ title: string; children: ReactNode }>) {
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-8 px-4 py-10 leading-relaxed sm:px-6">
      <Link
        href="/"
        className="flex items-center gap-2.5 self-start rounded-2xl font-display text-2xl font-bold tracking-tight focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-accent"
      >
        <BrandMark className="size-9" />
        Meridian
      </Link>
      <h1 className="font-display text-4xl font-bold text-balance">{title}</h1>
      {children}
    </main>
  );
}
