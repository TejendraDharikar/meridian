"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { type CalendarDate, formatFullDate } from "@/lib/calendar-date";
import { ACTIVITY_LABELS, SEX_LABELS } from "../labels";
import { toFormValues } from "../profile-form-schema";
import type { BodyProfile } from "../types";
import { ProfileForm } from "./profile-form";

const NOT_SET = "Not set";

function isEmpty(profile: BodyProfile): boolean {
  return Object.values(profile).every((value) => value === null);
}

function details(profile: BodyProfile): [string, string][] {
  const { height, goalWeight } = toFormValues(profile);
  return [
    ["Height", height === "" ? NOT_SET : `${height} cm`],
    ["Birth date", profile.birthDate ? formatFullDate(profile.birthDate) : NOT_SET],
    ["Sex", profile.sex ? SEX_LABELS[profile.sex] : NOT_SET],
    ["Activity", profile.activityLevel ? ACTIVITY_LABELS[profile.activityLevel] : NOT_SET],
    ["Goal weight", goalWeight === "" ? "Keep my weight" : `${goalWeight} kg`],
  ];
}

/** Height, birth date and the like. Opens as a form until something is filled in. */
export function ProfileCard({
  profile,
  today,
}: Readonly<{ profile: BodyProfile; today: CalendarDate }>) {
  const [isEditing, setIsEditing] = useState(false);
  const showsForm = isEditing || isEmpty(profile);
  return (
    <section
      aria-labelledby="body-details-heading"
      className="flex flex-col gap-4 rounded-3xl bg-surface p-5 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="body-details-heading" className="font-display text-xl font-bold">
          Your details
        </h2>
        {showsForm ? null : (
          <Button
            variant="secondary"
            onClick={() => {
              setIsEditing(true);
            }}
          >
            Edit details
          </Button>
        )}
      </div>
      {showsForm ? (
        <>
          <p className="text-sm text-ink/75">
            All optional, and only you see them. Each one lets Meridian work out more.
          </p>
          <ProfileForm
            profile={profile}
            today={today}
            onSaved={() => {
              setIsEditing(false);
            }}
            onCancel={
              isEditing
                ? () => {
                    setIsEditing(false);
                  }
                : undefined
            }
          />
        </>
      ) : (
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
          {details(profile).map(([label, value]) => (
            <div key={label}>
              <dt className="text-sm text-ink/75">{label}</dt>
              <dd className="font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}
