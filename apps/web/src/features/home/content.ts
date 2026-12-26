import type { Area } from "@/components/screens";

/** What search results and shared links say about Meridian. */
export const HOME_TITLE = "Meridian: a personal life tracker for your days, gym and money";
export const HOME_DESCRIPTION =
  "Plan your day, log workouts, track spending and budgets, and see goals, projects and habits add up. One life tracker for phone, tablet and computer.";

interface Feature {
  area: Area;
  title: string;
  description: string;
}

/** What each part of Meridian does, in the words people search for. */
export const FEATURES: readonly Feature[] = [
  {
    area: "today",
    title: "Daily planner",
    description:
      "Write the day as a list and tick it off. Routines come back on the days you choose, and what you missed can move to today.",
  },
  {
    area: "gym",
    title: "Workout log",
    description:
      "Save templates, log sets and weights, time your rests and see each new personal record.",
  },
  {
    area: "money",
    title: "Expense and budget tracker",
    description:
      "Type “coffee 250” and the form fills itself in. Set monthly budgets, record repeating bills and see your savings rate.",
  },
  {
    area: "plans",
    title: "Goals on a timeline",
    description: "Put trips, courses and deadlines on one timeline and see what is coming up.",
  },
  {
    area: "projects",
    title: "Project board",
    description: "Move work from pending to ongoing to done, by dragging or with one tap.",
  },
  {
    area: "metrics",
    title: "Habit and health metrics",
    description:
      "Sleep, water, mood, weight or any number you choose, with daily goals, streaks and trends.",
  },
];

interface Step {
  title: string;
  description: string;
}

export const STEPS: readonly Step[] = [
  {
    title: "Write it down",
    description: "Add a task, a set or an expense in one line, in a few seconds.",
  },
  {
    title: "Tick it off",
    description: "Watch the day’s ring fill as you finish things and log your numbers.",
  },
  {
    title: "See it add up",
    description: "Insights turns your week, month and year into simple charts.",
  },
];
