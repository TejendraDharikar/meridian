/** Source of the current time, injected so tests can control expiry and grace windows. */
export interface Clock {
  now(): Date;
}

export const systemClock: Clock = { now: () => new Date() };
