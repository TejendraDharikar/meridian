interface BrandMarkProps {
  /** Sizing classes, e.g. "size-9". */
  className?: string;
}

/**
 * The Meridian logo mark (docs/brand/meridian-mark.svg): the day as an arch with the sun at noon.
 * Decorative: it always sits next to the name, which screen readers read instead.
 */
export function BrandMark({ className = "" }: BrandMarkProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      aria-hidden="true"
      focusable="false"
      className={`shrink-0 ${className}`}
    >
      <rect width="64" height="64" rx="15" fill="#0D1B2A" />
      {/* A faint edge keeps the dark tile visible on the dark theme's background. */}
      <rect
        x="0.5"
        y="0.5"
        width="63"
        height="63"
        rx="14.5"
        fill="none"
        stroke="#EDF1F4"
        strokeOpacity="0.14"
        className="hidden dark:inline"
      />
      <path
        d="M11 45 A21 21 0 0 1 24.1 23.5"
        fill="none"
        stroke="#3DD6C6"
        strokeWidth="7"
        strokeLinecap="round"
      />
      <path
        d="M53 45 A21 21 0 0 0 39.9 23.5"
        fill="none"
        stroke="#3DD6C6"
        strokeWidth="7"
        strokeLinecap="round"
        strokeOpacity="0.45"
      />
      <circle cx="32" cy="22" r="7" fill="#FFB627" />
    </svg>
  );
}
