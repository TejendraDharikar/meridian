import type { ComponentType } from "react";
import {
  GymIcon,
  InsightsIcon,
  MetricsIcon,
  MoneyIcon,
  PlansIcon,
  ProjectsIcon,
  TodayIcon,
} from "./icons";

/** The parts of Meridian that have their own colour (`data-area` in globals.css). */
export type Area = "today" | "gym" | "money" | "insights" | "plans" | "projects" | "metrics";

export interface AppScreen {
  area: Area;
  href: string;
  label: string;
  /** One line for the More page. */
  description: string;
  Icon: ComponentType<{ className?: string }>;
}

/** Always one tap away, also in the phone's tab bar, which fits five tabs (ADR 0031). */
export const MAIN_SCREENS: readonly AppScreen[] = [
  {
    area: "today",
    href: "/today",
    label: "Today",
    description: "Plan the day and tick it off",
    Icon: TodayIcon,
  },
  {
    area: "gym",
    href: "/gym",
    label: "Gym",
    description: "Log workouts and see records",
    Icon: GymIcon,
  },
  {
    area: "money",
    href: "/money",
    label: "Money",
    description: "Spending, income and budgets",
    Icon: MoneyIcon,
  },
  {
    area: "insights",
    href: "/insights",
    label: "Insights",
    description: "Your week, month and year in bars",
    Icon: InsightsIcon,
  },
];

/** Behind "More" on phones, and in the row of tabs on wider screens. */
export const MORE_SCREENS: readonly AppScreen[] = [
  {
    area: "plans",
    href: "/plans",
    label: "Plans",
    description: "Goals on a timeline",
    Icon: PlansIcon,
  },
  {
    area: "projects",
    href: "/projects",
    label: "Projects",
    description: "Pending, ongoing and done",
    Icon: ProjectsIcon,
  },
  {
    area: "metrics",
    href: "/metrics",
    label: "Metrics",
    description: "Sleep, water, mood and other daily numbers",
    Icon: MetricsIcon,
  },
];

export const MORE_PATH = "/more";

export function isCurrentScreen(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}
