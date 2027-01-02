import Link from "next/link";
import type { ReactNode } from "react";
import { BrandMark } from "@/components/brand-mark";
import { TiltArea } from "@/components/ui/tilt-area";
import { AttemptsLeftNote } from "@/features/auth/components/attempts-left-note";
import { LegalFooter } from "@/features/legal/components/legal-footer";
import { LifeScene } from "@/features/home/components/life-scene";

const SCENE_TILT_DEGREES = 14;

/** The form, and beside it from `lg` up the 3D scene from the home page. */
export default function AuthLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <div className="lg:grid lg:min-h-dvh lg:grid-cols-2">
      <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-8 px-4 py-12">
        <p className="flex justify-center font-display text-4xl font-bold tracking-tight">
          <Link
            href="/"
            className="flex items-center gap-3 rounded-2xl focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-accent"
          >
            <BrandMark className="size-12" />
            Meridian
          </Link>
        </p>
        <div className="rounded-3xl bg-surface p-6 shadow-sm motion-safe:animate-rise-in sm:p-8">
          {children}
        </div>
        <AttemptsLeftNote />
        <LegalFooter />
      </main>
      <TiltArea
        maxDegrees={SCENE_TILT_DEGREES}
        className="m-4 hidden place-items-center overflow-clip rounded-3xl bg-hero-area lg:grid"
      >
        <LifeScene />
      </TiltArea>
    </div>
  );
}
