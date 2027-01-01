import type { Confirmation, DeviceLock } from "@/lib/device-lock";

/** A phone whose owner gives `answer` each time; `reasons` holds what was asked. */
export function createFakeDeviceLock(answer: Confirmation = "confirmed") {
  const reasons: string[] = [];
  const fake = {
    answer,
    reasons,
    confirm: (reason: string) => {
      reasons.push(reason);
      return Promise.resolve(fake.answer);
    },
  };
  return fake satisfies DeviceLock;
}
