# ADR 0009: Project board ordering and drag and drop

- Status: Accepted
- Date: 2026-11-28

## Context

Phase 6 added a Pending / Ongoing / Done board where cards are reordered and moved between
columns. Positions must stay correct when two moves happen at once (two tabs, a double drag), and
moving must work with mouse, touch and keyboard.

## Decision

- **Gap-free positions.** Each column holds positions 0..n-1. Create appends; delete closes the
  gap; move takes the card out of its column and inserts it at the target index (past the end means
  last). The pure `applyMove` (`services/project-board.ts`) computes the new order and only rows
  whose status or position changed are written. Reads order by `(position, id)`, so any stray
  duplicate heals on the next write.
- **One writer per user at a time.** Every position write runs in a transaction that first takes
  `SELECT … FOR UPDATE` on the user's own `User` row, so concurrent moves by the same user queue.
  It uses `READ COMMITTED` (ADR 0005), so different users never block each other through gap
  locks. No unique index on `(userId, status, position)`: shifting rows would trip it mid-update.
- **dnd-kit for dragging** (`@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/utilities`; MIT, no
  install scripts), approved by the owner. Drag by a handle (keeps buttons clickable), touch after
  a short press (keeps swipe-scrolling), keyboard with Space / arrows / Space / Escape. Custom
  announcements name the column and position. Cards also have a "→ next column" button. Projects
  are added in one place, a "New project" form above the board (column defaults to Pending).
- **Collision detection for several columns** follows dnd-kit's multiple-containers recipe:
  pointer-within, falling back to rectangle overlap; inside a non-empty column, the nearest card;
  briefly holding the last target after a card changes column. Plain closest-corners flipped a card
  between columns forever (React "maximum update depth"). Keyboard drags use closest corners with
  non-empty columns excluded, because a column shares its top-left corner with its first card.
- **The drag preview must stay unscaled at its root.** dnd-kit measures the overlay's first child;
  scaling it made the card's own slot look "below" it, so the first arrow key did nothing. The tilt
  and scale sit one element deeper. The preview is decorative: no second drag handle.
- **Optimistic moves without flicker.** The board keeps its own column order and adopts the
  server's order only when no drag is active; the cached board is rewritten at once and rolled back
  on failure.

- **Phones stack the columns vertically** instead of a sideways-swiping row (owner's call): the
  page scrolls as usual and nothing hides off-screen. Each column header is a collapse toggle
  (`aria-expanded`), remembered per device in `localStorage`; Done starts collapsed once it holds
  more than three cards. Headers are also drop targets: dropping a card on one sends it to the end
  of that column, so long or collapsed columns never mean a long drag. A header under the pointer
  wins over the card list beside it. From the `sm` breakpoint the columns sit side by side and do
  not collapse. The overview card drops its per-column tiles on phones (headers carry the counts).

## Consequences

- Any future position-bearing list (for example metric ordering) can reuse the lock-then-rewrite
  pattern and `applyMove`.
- Browser tests drive drags by waiting on the same signals a person gets (the handle reports
  pressed, the live region names the target); racing dnd-kit's measuring frame makes drags flaky.
