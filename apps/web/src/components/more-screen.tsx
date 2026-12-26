import Link from "next/link";
import { MORE_SCREENS } from "./screens";

/** The screens that do not fit in the phone's tab bar. */
export function MoreScreen() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-3xl font-bold">More</h1>
      <ul className="flex flex-col gap-3">
        {MORE_SCREENS.map(({ href, label, description, Icon }) => (
          <li key={href}>
            <Link
              href={href}
              className="flex items-center gap-4 rounded-3xl bg-surface p-5 shadow-sm transition-transform duration-150 active:scale-[0.98] motion-reduce:active:scale-100 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-accent/12 text-accent-strong">
                <Icon />
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="font-display text-lg font-bold">{label}</span>
                <span className="text-sm text-ink/75">{description}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
