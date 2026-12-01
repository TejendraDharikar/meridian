"use client";

import { type KeyboardEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";
import { getBodyFieldErrors, getProblemMessage } from "@/lib/problem";
import { useCreateCategory } from "../api/use-categories";
import type { Category, CategoryKind } from "../types";

interface NewCategoryFieldProps {
  kind: CategoryKind;
  onCreated: (category: Category) => void;
}

function categoryErrorMessage(error: unknown): string {
  return (
    getBodyFieldErrors(error).get("name") ??
    getProblemMessage(error, "Could not add the category. Please try again.")
  );
}

/**
 * Adds a category without leaving the current form. It lives inside another form, so it uses
 * buttons and Enter handling instead of a nested `<form>`.
 */
export function NewCategoryField({ kind, onCreated }: NewCategoryFieldProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [name, setName] = useState("");
  const createCategory = useCreateCategory();

  const close = () => {
    setIsOpen(false);
    setName("");
    createCategory.reset();
  };

  const submit = () => {
    createCategory.mutate(
      { body: { kind, name } },
      {
        onSuccess: (category) => {
          onCreated(category);
          close();
        },
      },
    );
  };

  const submitOnEnter = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    submit();
  };

  if (!isOpen) {
    return (
      <button
        type="button"
        className="min-h-11 self-start text-sm font-semibold text-accent underline underline-offset-4 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent"
        onClick={() => {
          setIsOpen(true);
        }}
      >
        New category
      </button>
    );
  }

  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-background p-3">
      <TextField
        label="New category name"
        value={name}
        maxLength={50}
        autoFocus
        error={createCategory.isError ? categoryErrorMessage(createCategory.error) : undefined}
        onChange={(event) => {
          setName(event.target.value);
        }}
        onKeyDown={submitOnEnter}
      />
      <div className="flex gap-2">
        <Button
          onClick={submit}
          disabled={name.trim().length === 0}
          isPending={createCategory.isPending}
          pendingLabel="Adding…"
        >
          Add category
        </Button>
        <Button variant="secondary" onClick={close}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
