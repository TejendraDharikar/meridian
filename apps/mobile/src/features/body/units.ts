// Copied from apps/web/src/features/body/units.ts. Keep the two the same; share them on a third copy.

const KILOGRAMS_PER_POUND = 0.45359237;
const CENTIMETERS_PER_INCH = 2.54;

const KILOGRAMS_PER_UNIT = new Map([
  ["kg", 1],
  ["kgs", 1],
  ["lb", KILOGRAMS_PER_POUND],
  ["lbs", KILOGRAMS_PER_POUND],
]);
const CENTIMETERS_PER_UNIT = new Map([
  ["cm", 1],
  ["in", CENTIMETERS_PER_INCH],
  ["inch", CENTIMETERS_PER_INCH],
  ["inches", CENTIMETERS_PER_INCH],
]);

function perUnit(factors: ReadonlyMap<string, number>, unit: string | null): number | null {
  return factors.get(unit?.trim().toLowerCase() ?? "") ?? null;
}

/** How many kilograms one of the unit is, or null when it is not a weight we know. */
export function kilogramsPer(unit: string | null): number | null {
  return perUnit(KILOGRAMS_PER_UNIT, unit);
}

/** How many centimetres one of the unit is, or null when it is not a length we know. */
export function centimetersPer(unit: string | null): number | null {
  return perUnit(CENTIMETERS_PER_UNIT, unit);
}
