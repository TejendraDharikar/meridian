# ADR 0036: Quick add for money reads the line with rules

- Status: Accepted
- Date: 2026-12-26
- Builds on: [ADR 0025](0025-installable-offline-web-app.md)

## Context

[The AI roadmap](../AI_ROADMAP.md) starts with a typed line, such as "450 momo", that fills in the
transaction form. A model costs money per line, needs a key and a connection, and sends what was
typed to another company. Most lines are an amount and a word or two.

## Decision

- **Rules in the browser read the line,** on the website. Nothing is sent anywhere, it works offline
  and it costs nothing. The rules know the amount, "spent" or "got", days such as "yesterday",
  "last friday" and "20 dec", and what is left is the note. English only.
- **It fills in the form and never saves.** The cursor goes to the first open field, or to "Add
  transaction".
- **Unclear parts stay empty.** Two numbers leave the amount open unless one is marked, as in
  "2 coffees rs 450". So does another currency's symbol. "4,50" does too, as it could be 4.50 or 450.
- **"got" means income only next to the amount:** "got 50000 salary" is income, "got momo 450" is
  not.
- **The category is the one the same note had last,** or else one named in the line. Earlier notes
  come from the transactions already on the device, so an old note may not be remembered.
- **A day without a year is the latest one that has passed,** as money is entered after it moved.

## Consequences

- The cursor now starts in the quick line instead of Amount when New transaction is opened.
- A foreign currency written as a word is not noticed: "5 usd" fills in 5 in the user's currency,
  with "usd" in the note.
- A model can still take over for the lines the rules leave open, behind the same form.
