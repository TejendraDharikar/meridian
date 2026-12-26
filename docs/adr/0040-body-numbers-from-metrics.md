# ADR 0040: Body numbers come from metrics and a small profile

- Status: Accepted
- Date: 2026-12-26
- Builds on: [ADR 0010](0010-metric-entries-and-the-trend-chart.md), [ADR 0030](0030-gym-workouts-and-records.md)

## Context

The owner asked for height, weight and the calculations that follow from them, and for things to be
logical. Weight could already be tracked as a metric.

## Decision

- **Weight and measurements stay ordinary metrics.** The Body view (in Gym) reads and logs the same
  "Weight", "Waist" and so on as the Metrics screen, found by name, which is unique per user. A
  second copy would drift from the first. Renaming the metric takes it out of the Body view.
- **`BodyProfile` holds only what rarely changes:** height, birth date, sex, activity level and goal
  weight. Every field is optional, and `PUT` replaces them all, so any of them can be cleared.
- **The numbers are worked out on the device, not stored.** They follow from the profile and the
  latest weight, so a stored copy could only be wrong. BMI uses WHO classes, calories the
  Mifflin-St Jeor equation, and the goal date a straight line through the last six weeks.
- **Nothing is guessed, and adults only.** A number whose inputs are missing says what to add. BMI,
  calories, protein and waist need a birth date that makes the person 18 or older.
- **It never suggests an unhealthy target.** Losing is 15% under a normal day, which stays above
  what the body burns at rest, and a goal below the healthy range gets a warning and no cut.
- **Metrics have a rhythm.** Today asks for weight weekly and for measurements every four weeks.
  Asking daily, as for sleep, would make the day look unfinished for no reason.
- **Insights compares days, and says that is all it does.** Sleep, mood and training are shown side
  by side from three days on each side, with the note that one need not cause the other.

## Consequences

- The formulas exist twice, in the web and Android apps, like the other shared rules (ADR 0028).
  Their tests use the same examples.
- A weight in a unit other than kg or lb still shows its trend, but not the numbers.
