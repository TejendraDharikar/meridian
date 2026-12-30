// Copied from apps/web/src/features/categories/category-colors.ts. Keep the two the same; share them
// on a third copy.

/**
 * The colours a category can have. The starter categories use these too. A fixed set keeps every
 * dot distinct on both themes and is quicker to pick on a phone than a colour wheel (ADR 0019).
 */
export const CATEGORY_COLORS = [
  { value: "#0E7C86", name: "Teal" },
  { value: "#2A9D8F", name: "Green" },
  { value: "#3D5A80", name: "Blue" },
  { value: "#264653", name: "Navy" },
  { value: "#9B5DE5", name: "Purple" },
  { value: "#C44569", name: "Rose" },
  { value: "#E76F51", name: "Coral" },
  { value: "#F4A261", name: "Orange" },
  { value: "#FFB627", name: "Amber" },
  { value: "#8D99AE", name: "Grey" },
] as const;

/** Colours compare without case: the API accepts "#0e7c86" and "#0E7C86" alike. */
export function isSameColor(a: string, b: string): boolean {
  return a.toLowerCase() === b.toLowerCase();
}
