# ADR 0038: A public home page, and depth without a 3D engine

- Status: Accepted
- Date: 2026-12-26
- Builds on: [ADR 0031](0031-more-tab-insights-and-motion.md)

## Context

The owner asked for a more attractive, 3D animated look and for the site to be found by search
engines. `/` only redirected to Today, so there was no page a search engine could show.

## Decision

### Look

- **Each area has its own colour** (`data-area`, `*-area` utilities). A unit test checks that every
  one is readable in both themes.
- **From `lg` up the menu is beside the page.** Screens keep their reading width unless they ask for
  more with `data-wide`, as Today does.
- **Inside a screen the accent is the area's colour**, so buttons, ticks and links match its hero
  card. Meanings keep their own tokens: "in progress" is teal in Plans and Projects alike, and chart
  series do not change with the screen.
- **Depth is drawn with CSS 3D transforms, not a WebGL engine** such as Three.js. An engine adds
  hundreds of kilobytes and a second way to draw things, for cards the browser can already turn.
- **Movement answers the person:** the mouse, scrolling, a tick, or a page arriving once. Nothing
  loops, so nothing needs a pause button (WCAG 2.2.2). Reduced motion leaves all of it out.
- **Charts stay flat.** Perspective makes bars harder to compare. Cards that hold a chart only lift,
  and the Metrics hero lies still while it shows one.

### Home page and search engines

- **`/` is a static page for everyone.** A script in it sends people signed in on this device to
  Today before it paints, by looking for the saved copy of their account (ADR 0025). The session
  cookies cannot tell: one lasts 15 minutes, the other is only sent to the sign-in endpoints.
- **Only `/`, `/register` and `/login` may be indexed.** Every other page says `noindex`. They are not
  blocked in `robots.txt`, because a blocked page can still be listed by its address.
- **`SITE_URL` turns indexing on.** Without it `robots.txt` refuses everything, so test deployments
  stay out of search results.

## Consequences

- The share image (`src/app/opengraph-image.png`) is a picture of the home page. Take it again after
  a redesign.
- Sliding the menu highlight and turning with the scroll need recent browsers. Older ones show the
  same pages without that movement.
