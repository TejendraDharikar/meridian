# Google Play listing

Paste each block into **Play Console → Grow users → Store presence → Main store listing**. Google's
limits are in the headings. Say only what the app does today, and change this file with the app.

- Category: **Productivity**. Type: **App**. Price: **Free** (a free app can never become paid later,
  though it can sell things inside).
- Contact email: the address in `CONTACT_EMAIL` ([runbook, step 6](../RUNBOOK.md)). It is public.
- Website: `https://<your domain>`. Privacy policy: `https://<your domain>/privacy`.

## App name (30)

```text
Meridian: Life Tracker
```

## Short description (80)

```text
Plan your day, log workouts, track spending and see your habits add up.
```

## Full description (4,000)

```text
Meridian keeps your days, workouts, money, goals and habits in one calm place, so you can see how they add up.

TODAY
• Write your day as a list and tick things off.
• Set routines that come back on the days you choose.
• Move what you missed yesterday to today with one tap.
• See what needs you: plans ending soon, payments due and values to log.

GYM
• Save workouts such as push, pull and leg day, with planned sets and reps.
• Log weights, reps and timed sets, with a timer for your rests.
• See new personal records, and your progress week by week.

MONEY
• Type "coffee 250" and the form fills itself in.
• Set monthly budgets and see when one is near its limit.
• Record repeating bills and income.
• See where your money went, in simple charts.
• Lock your amounts with your fingerprint or screen lock.

METRICS
• Log sleep, water, mood, weight or any number you choose.
• Set goals and keep your streaks going.
• Get estimates such as BMI and daily calories, if you add your height and weight.

PLANS AND PROJECTS
• Put trips, courses and deadlines on a timeline.
• Move projects from pending to ongoing to done.

INSIGHTS
• See your week, month or year in charts.
• Look back with a weekly review.

MADE FOR EVERY DAY
• Open your latest screens without a connection. Activities, transactions, finished workouts and logged values are sent when you are back online.
• Set reminders on your phone, so a day is not forgotten.
• Use the same account in the app and on the website.

YOUR DATA STAYS YOURS
• No ads, no tracking, and your data is never sold.
• Meridian does not connect to your bank. You type in only what you want to track.
• Download your data as CSV files at any time.
• Delete your account, and everything in it, from the app.

You need a free account with an email address.

Meridian is not a medical device and does not diagnose, treat, cure, or prevent any medical condition. Its body numbers are general estimates for adults. Consult a healthcare professional for medical advice, diagnosis or treatment.
```

## Release notes for the first version (500)

```text
The first version of Meridian: your days, workouts, money, plans, projects and metrics in one app.
```

## Images

All are in [images](images). They show invented demo data.

| File                                          | Where it goes     | Google's rule                                    |
| --------------------------------------------- | ----------------- | ------------------------------------------------ |
| `icon-512.png`                                | App icon          | 512 × 512 PNG, full square (Google rounds it)    |
| `feature-graphic.png`                         | Feature graphic   | 1024 × 500, no transparency, no prices or awards |
| `phone/1-today.png` up to `phone/8-plans.png` | Phone screenshots | 2 to 8, each side 320 to 3,840 px                |

Text for people who cannot see the images (140 each):

| Screenshot       | Text                                                                         |
| ---------------- | ---------------------------------------------------------------------------- |
| `1-today`        | Today: a daily list with two of five activities ticked off.                  |
| `2-gym`          | Gym: this week's workouts, and saved leg, pull and push days ready to start. |
| `3-gym-progress` | Gym progress: a bar chart of the weight lifted each week.                    |
| `4-money`        | Money: income, spending and a ring showing where the month's money went.     |
| `5-budgets`      | Budgets: bars showing how much of each monthly budget is used.               |
| `6-metrics`      | Metrics: today's mood and sleep, with a goal and streaks.                    |
| `7-insights`     | Insights: charts of the activities done and the time spent this week.        |
| `8-plans`        | Plans: goals on a timeline, with what is done, overdue and in progress.      |

To retake them, use the emulator with the seeded demo account, never a real one, and keep the Money
lock off: Android blocks screenshots while it is on and open.
