"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import type { CalendarDate } from "@/lib/calendar-date";
import { getBodyFieldErrors, getProblemMessage } from "@/lib/problem";
import { useCreateActivity } from "../api/use-activity-mutations";
import { MAX_TITLE_LENGTH } from "../schemas";

function quickAddError(error: unknown): string {
  return (
    getBodyFieldErrors(error).get("title") ??
    getProblemMessage(error, "Could not add it. Please try again.")
  );
}

/**
 * Adds an activity from just its title, so planning the day is as quick as writing a list. Minutes
 * and category can be added later with Edit. The field keeps focus for the next one.
 */
export function QuickAddActivity({ date }: Readonly<{ date: CalendarDate }>) {
  const [title, setTitle] = useState("");
  const createActivity = useCreateActivity();
  const inputId = useId();
  const errorId = useId();
  const trimmed = title.trim();

  return (
    <form
      aria-label="Quick add"
      noValidate
      className="flex flex-col gap-1.5"
      onSubmit={(event) => {
        event.preventDefault();
        if (trimmed === "") return;
        createActivity.mutate(
          { body: { date, title: trimmed } },
          {
            onSuccess: () => {
              setTitle("");
            },
          },
        );
      }}
    >
      <label htmlFor={inputId} className="sr-only">
        New activity title
      </label>
      <div className="flex gap-2">
        <input
          id={inputId}
          value={title}
          maxLength={MAX_TITLE_LENGTH}
          autoComplete="off"
          placeholder="Add an activity…"
          aria-invalid={createActivity.isError}
          aria-describedby={createActivity.isError ? errorId : undefined}
          onChange={(event) => {
            setTitle(event.target.value);
            if (createActivity.isError) createActivity.reset();
          }}
          className="min-h-11 min-w-0 flex-1 rounded-xl border border-ink/20 bg-surface px-4 text-base placeholder:text-ink/60 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent"
        />
        <Button
          type="submit"
          disabled={trimmed === ""}
          isPending={createActivity.isPending}
          pendingLabel="Adding…"
        >
          Add
        </Button>
      </div>
      {createActivity.isError ? (
        <p id={errorId} role="alert" className="text-sm font-medium text-danger">
          {quickAddError(createActivity.error)}
        </p>
      ) : null}
    </form>
  );
}
