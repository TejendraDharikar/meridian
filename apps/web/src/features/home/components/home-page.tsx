import Link from "next/link";
import { BrandMark } from "@/components/brand-mark";
import { MAIN_SCREENS, MORE_SCREENS } from "@/components/screens";
import { TiltArea } from "@/components/ui/tilt-area";
import { LOGIN_PATH, REGISTER_PATH } from "@/features/auth/routes";
import { LegalFooter } from "@/features/legal/components/legal-footer";
import { FEATURES, STEPS } from "../content";
import { LifeScene } from "./life-scene";

const SCENE_TILT_DEGREES = 14;
const CARD_TILT_DEGREES = 8;
const ICONS = new Map([...MAIN_SCREENS, ...MORE_SCREENS].map(({ area, Icon }) => [area, Icon]));

const LINK_BASE_CLASSES =
  "inline-flex min-h-12 items-center justify-center rounded-full px-6 font-semibold transition-[background-color,transform] duration-150 active:scale-[0.97] motion-reduce:active:scale-100 focus-visible:outline-3 focus-visible:outline-offset-2";
/** Amber with dark text, 10:1, on the dark hero cards. */
const PRIMARY_LINK_CLASSES = `${LINK_BASE_CLASSES} bg-highlight text-hero hover:bg-white focus-visible:outline-white`;
const QUIET_LINK_CLASSES = `${LINK_BASE_CLASSES} text-white ring-1 ring-white/35 hover:bg-white/10 focus-visible:outline-highlight`;

function Hero() {
  return (
    <TiltArea maxDegrees={SCENE_TILT_DEGREES} className="overflow-clip bg-hero-area text-white">
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 pt-4 sm:px-6 sm:pt-6">
        <span className="flex items-center gap-2.5 font-display text-2xl font-bold tracking-tight">
          <BrandMark className="size-9" />
          Meridian
        </span>
        <Link href={LOGIN_PATH} className={QUIET_LINK_CLASSES}>
          Log in
        </Link>
      </header>
      <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-x-8 gap-y-4 px-4 pt-10 pb-16 sm:px-6 lg:grid-cols-2 lg:pt-8 lg:pb-24">
        <div className="flex flex-col items-start gap-6">
          <h1 className="font-display text-4xl leading-tight font-bold text-balance sm:text-5xl xl:text-6xl">
            Your whole life, in one calm place
          </h1>
          <p className="max-w-lg text-lg text-white/90">
            Meridian is a personal life tracker. Plan your day, log workouts, watch your money and
            see goals, projects and habits add up.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href={REGISTER_PATH} className={PRIMARY_LINK_CLASSES}>
              Start tracking
            </Link>
            <a href="#features" className={QUIET_LINK_CLASSES}>
              See what it does
            </a>
          </div>
        </div>
        <LifeScene />
      </div>
    </TiltArea>
  );
}

function Features() {
  return (
    <section
      id="features"
      aria-labelledby="features-heading"
      className="mx-auto flex max-w-6xl scroll-mt-6 flex-col gap-8 px-4 sm:px-6"
    >
      <h2
        id="features-heading"
        className="max-w-2xl font-display text-3xl font-bold text-balance sm:text-4xl"
      >
        Six trackers that know about each other
      </h2>
      <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map(({ area, title, description }) => {
          const Icon = ICONS.get(area);
          return (
            <li key={area} data-area={area} className="reveal-3d">
              <TiltArea
                maxDegrees={CARD_TILT_DEGREES}
                className="group tilt-3d h-full rounded-3xl bg-surface p-6 shadow-sm hover:shadow-xl"
              >
                <span className="depth-3d grid size-14 motion-safe:group-hover:translate-z-12 place-items-center rounded-2xl bg-area/14 text-area">
                  {Icon ? <Icon className="size-7" /> : null}
                </span>
                <h3 className="depth-3d mt-5 font-display motion-safe:group-hover:translate-z-6 text-xl font-bold">
                  {title}
                </h3>
                <p className="mt-2 text-ink/75">{description}</p>
              </TiltArea>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Steps() {
  return (
    <section
      aria-labelledby="steps-heading"
      className="mx-auto flex max-w-6xl flex-col gap-8 px-4 sm:px-6"
    >
      <h2 id="steps-heading" className="font-display text-3xl font-bold sm:text-4xl">
        A minute here and there
      </h2>
      <ol className="grid gap-8 md:grid-cols-3">
        {STEPS.map(({ title, description }, index) => (
          <li key={title} className="reveal-3d flex gap-4">
            <span
              aria-hidden="true"
              className="grid size-11 shrink-0 place-items-center rounded-full bg-accent font-display text-lg font-bold text-on-accent"
            >
              {index + 1}
            </span>
            <div>
              <h3 className="font-display text-xl font-bold">{title}</h3>
              <p className="mt-1 text-ink/75">{description}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

function SignUpCall() {
  return (
    <section aria-labelledby="start-heading" className="mx-auto w-full max-w-6xl px-4 sm:px-6">
      <div className="flex flex-col items-start gap-6 rounded-3xl bg-hero-area p-8 text-white shadow-lg sm:p-12">
        <h2 id="start-heading" className="font-display text-3xl font-bold text-balance sm:text-4xl">
          Start with today
        </h2>
        <p className="max-w-xl text-lg text-white/90">
          It works in the browser on any device and can be installed like an app. Today and Money
          keep working without a connection.
        </p>
        <Link href={REGISTER_PATH} className={PRIMARY_LINK_CLASSES}>
          Create an account
        </Link>
      </div>
    </section>
  );
}

/** The public page at `/`: what Meridian does, for visitors and search engines. */
export function HomePage() {
  return (
    <main className="flex flex-col gap-20 pb-20 sm:gap-28">
      <Hero />
      <Features />
      <Steps />
      <SignUpCall />
      <LegalFooter />
    </main>
  );
}
