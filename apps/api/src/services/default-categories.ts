import type { NewCategory } from "../repositories/category.repository.js";

/** Given to every new account so the Today and Money forms are usable straight away. */
export const DEFAULT_CATEGORIES: readonly NewCategory[] = [
  { kind: "ACTIVITY", name: "Exercise", color: "#0E7C86" },
  { kind: "ACTIVITY", name: "Study", color: "#3D5A80" },
  { kind: "ACTIVITY", name: "Work", color: "#FFB627" },
  { kind: "ACTIVITY", name: "Home", color: "#8D99AE" },
  { kind: "EXPENSE", name: "Food", color: "#E76F51" },
  { kind: "EXPENSE", name: "Transport", color: "#2A9D8F" },
  { kind: "EXPENSE", name: "Rent", color: "#264653" },
  { kind: "EXPENSE", name: "Bills", color: "#F4A261" },
  { kind: "INCOME", name: "Salary", color: "#0E7C86" },
  { kind: "INCOME", name: "Other income", color: "#FFB627" },
];

/** Used when a category is created without a colour. */
export const DEFAULT_CATEGORY_COLOR = "#8D99AE";
