import type { ButtonHTMLAttributes, Ref } from "react";

type ButtonVariant = "primary" | "secondary" | "danger";

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: "bg-accent text-on-accent hover:bg-accent-strong",
  secondary: "bg-surface text-ink ring-1 ring-ink/15 hover:bg-ink/5",
  danger: "bg-danger text-on-danger hover:bg-danger-strong",
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  ref?: Ref<HTMLButtonElement>;
  /** Shows a busy label and blocks repeat clicks while a request runs. */
  isPending?: boolean;
  pendingLabel?: string;
}

export function Button({
  variant = "primary",
  isPending = false,
  pendingLabel,
  disabled,
  className = "",
  children,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled ?? isPending}
      aria-busy={isPending || undefined}
      className={`inline-flex min-h-11 items-center justify-center rounded-full px-5 font-semibold transition-[color,background-color,box-shadow,transform] duration-150 active:scale-[0.97] disabled:active:scale-100 motion-reduce:active:scale-100 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-60 ${VARIANT_CLASSES[variant]} ${className}`}
      {...props}
    >
      {isPending && pendingLabel ? pendingLabel : children}
    </button>
  );
}
