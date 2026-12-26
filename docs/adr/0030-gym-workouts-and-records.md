# ADR 0030: Gym workouts, sets and records

- Status: Accepted
- Date: 2026-12-26

## Context

The owner asked for a gym part: log what was lifted, see it grow, and keep logging fast between
sets. Activities hold a title and minutes, and metrics hold one number a day, so neither can hold
sets of reps and weight.

## Decision

### Data

- **`Exercise`, `Workout`, `WorkoutSet`** and **`WorkoutTemplate`** with its exercises. A set
  carries `userId` as well as `workoutId`, so every query filters by user like the rest of the app.
- **An exercise has a kind** that decides what its sets hold: `STRENGTH` is reps and weight,
  `BODYWEIGHT` is reps and an optional added weight, `CARDIO` is a duration and an optional
  distance. The service checks each set against the kind (400 naming the field). The kind cannot be
  changed later, because saved sets were recorded for it.
- **Weights are whole grams** (kilograms on screen), distances whole meters, durations whole
  seconds. 22.5 kg is then exact and totals are integers, the same reasoning as minor units for
  money.
- **An exercise appears once per workout.** One `position` through the whole workout then keeps the
  order of both exercises and sets.
- **An exercise used by a workout cannot be deleted** (409, from a `NO ACTION` foreign key), so
  history is not lost by accident. `NO ACTION` rather than `RESTRICT`, so deleting an account can
  still remove both. Templates simply drop a deleted exercise.
- **Twenty starter exercises** are given at sign-up. The migration adds them to existing accounts.

### API

- A workout is saved whole: `POST` creates it and `PUT` replaces it with all its sets. There are no
  endpoints for single sets, because the app keeps the workout in progress on the device.
- `POST /v1/workouts` takes a device-made id (ADR 0025), so a retry on gym Wi-Fi saves once.
- A workout cannot be on a future day, like metric values (ADR 0010).
- **Records and trends are calculated, never stored.** `GET /v1/exercises/{id}/progress` gives last
  time's sets, the records and the last 20 workouts; `GET /v1/gym/trend` gives totals per week and
  sets per muscle group. Editing or deleting a workout therefore corrects the records by itself.
- The one-rep max is an **Epley estimate** (weight × (1 + reps ÷ 30)) from sets of at most 12 reps.
- Weeks run Monday to Sunday, as routines number their days (ADR 0023).

### Web

- **The workout in progress is saved on the device** after every change, under a key with the user's
  id, and is removed when it is saved, discarded, or on log out. Closing the browser between sets
  loses nothing, and finishing without a connection keeps it there to try again.
- A new set starts with last time's numbers, so a repeat of last week needs only a tick per set.
- The rest timer is worked out from a finish time, so it stays right when the phone sleeps.
- A record is celebrated only when there was an earlier record to beat.

## Consequences

- Progress reads every set of one exercise. That is a few thousand rows after years of training; if
  it ever gets slow, records can be calculated in SQL.
- Supersets, drop sets, rest times and effort ratings are not recorded.
- Weights are in kilograms only. Pounds would be a display setting on top of grams.
