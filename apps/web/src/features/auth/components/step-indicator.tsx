const TOTAL_STEPS = 3;

/** "Step 2 of 3" above each sign-up and reset form, so users know how far they are. */
export function StepIndicator({ step }: Readonly<{ step: 1 | 2 | 3 }>) {
  return (
    <p className="mb-1 text-sm font-semibold text-accent">
      Step {step} of {TOTAL_STEPS}
    </p>
  );
}
