/** Marks an entry whose save has not reached the server yet (ADR 0025, step 4). */
export function WaitingLabel() {
  return (
    <span className="inline-block rounded-full bg-ink/8 px-2 py-0.5 text-xs font-semibold text-ink/80">
      Waiting to send
    </span>
  );
}
