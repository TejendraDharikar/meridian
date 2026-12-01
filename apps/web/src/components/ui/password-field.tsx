"use client";

import { useId, useState, type ComponentProps } from "react";
import { TextField } from "./text-field";

type PasswordFieldProps = Omit<ComponentProps<typeof TextField>, "type" | "endAdornment">;

/**
 * A password input with a "Show" button, so people can check what they typed. Showing is per
 * field and resets when the page reloads.
 */
export function PasswordField({ id, ...props }: PasswordFieldProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const [isVisible, setIsVisible] = useState(false);

  return (
    <TextField
      id={inputId}
      type={isVisible ? "text" : "password"}
      // Browsers must not autocorrect or capitalise a visible password.
      autoCapitalize="none"
      autoCorrect="off"
      spellCheck={false}
      endAdornment={
        <button
          type="button"
          aria-controls={inputId}
          aria-label={isVisible ? "Hide password" : "Show password"}
          onClick={() => {
            setIsVisible((visible) => !visible);
          }}
          className="min-h-9 min-w-14 rounded-lg px-3 text-sm font-semibold text-accent hover:bg-ink/5 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          {isVisible ? "Hide" : "Show"}
        </button>
      }
      {...props}
    />
  );
}
