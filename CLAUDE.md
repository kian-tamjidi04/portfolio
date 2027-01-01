# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev      # Vite dev server
npm run build    # tsc -b && vite build  → outputs to dist/
npm run lint     # eslint .
npm run preview  # serve the production build
```

There is no test suite and no test runner configured. `npm run build` (which runs
`tsc -b` first) and `npm run lint` are the only automated checks.

## Deployment

GitHub Pages serves the site from the committed `docs/` directory, not from `dist/`.
`vite.config.ts` sets `base: '/portfolio/'`, so built asset paths are `/portfolio/...`.

`npm run build` writes to `dist/` (untracked). Publishing a change requires copying the
build output into `docs/` and committing it — history shows these as "new build" commits.
`dist/` alone is never deployed; if `docs/` isn't updated, the live site does not change.

## Versioning the overhaul

The site is mid a UX/UI overhaul, done as short-lived branches per redesign phase,
PR'd into `main`, then deleted — GitHub should only ever hold `main` plus whatever
branch is actively in flight. Each presentable phase that lands on `main` gets an
annotated git tag (`v1.0.0` is the pre-overhaul baseline). Tags double as rollback
points and as the chronological record for an eventual before/after case study. Two
skills automate this:

- **`tag-milestone`** — tags the current `main` after a redesign phase merges.
- **`rollback-release`** — reverts `main` (and therefore the live site, since `docs/`
  is committed) back to a previously tagged milestone.

Never delete or move the `v1.0.0` tag.

## Architecture

React 19 + Vite, with three.js through React Three Fiber. Content is separated from presentation.

- **`src/content.ts`** — all site copy and data as typed exports, in one `portfolioCards: PortfolioCard[]`
  array. Content edits belong here, never in components. Its shape still follows the bento it was written
  for, so some fields are no longer shown. Prose fields are `string[]`, one entry per bullet.
- **`src/briefcase/pages.ts`** lays that text out as the briefcase's folders, and
  **`src/card-holder/items.ts`** as the phone's cards. `items.ts` picks projects by id and bolds phrases
  word for word, so check both after rewording or removing content.
- **`src/briefcase/App.tsx`** picks the briefcase or, on a narrow screen, the card holder
  (`src/card-holder/`). Each is its own download.
- **`src/briefcase/Fallback.tsx`** sends visitors to the bento (`bento/?from=no-3d`) when 3D can't be
  shown: no WebGL, or a download that failed.
- Styles are in `briefcase.css`, `contactCard.css` and `card-holder.css`. No utility framework.

## Versions and the time machine

Each past version of the site stays visitable from the "time machine", a corner button that opens a
stack of screenshots. Only the current version is ever edited.

| Address | What | Source |
|---|---|---|
| `/portfolio/` | The 3D briefcase (phones: the card holder) | `src/`, `index.html` |
| `/portfolio/bento/` | The 2026 bento grid, frozen at tag `v1.1.0-bento` | `public/bento/` (build output, don't edit) |

- `public/time-machine.js` is plain JavaScript with a shadow root, loaded by every version. Its `STOPS`
  list is the only list of versions. The bento styles it from outside through `::part(open)`.
- The time machine's button hides whenever something is out, through `body:has(...)` rules in
  `briefcase.css`. Anything new that covers the screen needs adding there.
- `public/bento/index.html` was edited by hand after the build: `noindex`, the time machine script, and
  where its button sits.
- `vite.config.ts` has a small dev-server plugin so that `/portfolio/bento/` resolves as it does on
  GitHub Pages. Without it, a visitor without 3D is redirected forever in `npm run dev`.

### Freezing the current version when a new one replaces it

1. Tag what is live on `main` (see `tag-milestone`).
2. In a temporary `git worktree` of that tag, install and run `npm run build -- --base=/portfolio/<name>/`.
3. Copy that `dist/` to `public/<name>/`, without the older frozen folders or `time-machine*` inside it.
4. In its `index.html`, add `noindex` and `<script src="/portfolio/time-machine.js"></script>`, and remove
   any time machine script or analytics redirect that no longer applies.
5. Add the stop to `time-machine.js` with its two screenshots in `public/time-machine/`: `<name>.jpg`
   (1000 wide, 16:10) and `<name>-phone.jpg` (480 wide, 3:4, the top of a 390 px screen). Add `public/<name>` to the ignores in `eslint.config.js` and the plugin in `vite.config.ts`.

### Other notes

- Google Analytics 4 loads from `index.html`; use `trackEvent()` from
  `src/utils/analytics.ts`. Events: `tile_click` (a section came out), `link_click` (any link off the site,
  noted in `briefcase/App.tsx`), `car_launch` and `time_travel`. Sections go through `trackTileClick()`,
  whose `TILE_METADATA` labels (`src/lib/tileAnalytics.ts`) are decoupled from visible copy and match the
  bento's, so the two can be compared.
- Icons: Font Awesome React components for glyphs; brand/company SVGs live in `public/`
  and are referenced by relative URL from `content.ts` (`'./github.svg'`), then mirrored
  into `docs/` by the build copy.
- Fonts: one family, Plus Jakarta Sans, as a single variable `.woff2` in `src/assets/fonts/`.
  `src/fonts.css` declares it along with the only type tokens on the site, shared by the
  briefcase and the card holder: five sizes (`--text-sm/md/lg/xl/display`) and two
  weights (`--weight-regular/bold`). Don't add literal `font-size`s. `.card-holder` (the phone version) redeclares
  the five sizes 2px larger, so its smallest text is 16px. `.folder` sets
  `--type-zoom` because its pages are drawn smaller than they are laid out.
- Lettering in the 3D scenes (labels, tag, swatches, business card, metal cards) is drawn on
  canvases with `setType()` from `src/briefcase/letters.ts`, over the models' own lettering.
- The briefcase's business card is artboard 65.3 of the "Contact Me business card" canvas, copied exactly.
  `src/briefcase/cardDesign.ts` holds its numbers, used by both the live HTML card (`ContactCard.tsx`,
  `cardMotion.ts`, `contactCard.css`) and the matching print on the 3D card (`cardPrint.ts`). It is laid out in the
  artboard's own pixels, so it is the exception to the type tokens above.
- The toy car that jumps over the open briefcase ("Launch the car") is a fixed script, not a simulation:
  `src/briefcase/stunt.ts` holds its timings, sizes and `carAt(time)`, and `ToyCar.tsx` draws it. If you change the jump,
  check that through its roll the car still clears the case's rim (0.096 m) and stays under the top of the card's
  sleeve (0.236 m). `public/models/toy-car.glb` was converted from
  Kian's 3D Builds design, in metres with its nose towards +x; its wheels turn as `front_axle` and `rear_axle`.
  `stunt` in `BriefcasePage.tsx` locks everything but the camera for the run.
- `concepts/` holds untracked standalone design experiments; it is not part of the
  deployed site.
