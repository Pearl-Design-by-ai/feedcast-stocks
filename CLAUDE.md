# FeedCast Markets (feedcast-stocks) — Quick Reference

> PUBLIC repo (AGPL-3.0). Consumer-facing product features only — all
> proprietary analysis, AI prompts and scoring live in the PRIVATE
> `markets-engine` (nested at `markets-engine/`, its own repo/remote),
> reached over a token-authenticated HTTP API via `lib/engine-client.ts`.
> New intelligence = add to the engine + a thin proxy shim here.

## Living-terminal cosmetic layer (globals.css)

The engagement layer at the bottom of `app/globals.css` (search
"Living-terminal layer") keys off the shared card grammar via
**class-substring selectors**:

```css
main [class*="rounded-xl"][class*="bg-gray-900/"] { … }
```

- Cards get their load-in rise + stagger from carrying BOTH `rounded-xl`
  (or `rounded-2xl`) and a `bg-gray-900/…` opacity class. If a card's
  classes are refactored away from that pair, its animation silently stops
  (nothing breaks) — keep the pair, or extend the selectors.
- `.tabular-nums` marks every numeric readout. Under the paper design it
  prints in Libre Franklin lining tabular figures (big `text-2xl`+ figures in
  Source Serif 4). Don't hand-set fonts on numbers; just use `tabular-nums`.
- All motion sits behind `prefers-reduced-motion`; keep it that way.
- The Market Pulse tape (`components/MarketPulseTape.tsx`) and tone aura
  (`components/ToneAura.tsx`) read the cached signals report — they render
  nothing when the engine is unreachable. Wrap both in `<Suspense>`.

## Paper design (lib/paper.ts + app/paper.css)

Markets wears the FeedCast main-site paper look (owner-only power tool since
the closure). `lib/paper.ts` holds the day (Lavender #F2F2FE) and night
palettes as the runtime vars globals.css reads; the (root) layout and
`/closed` inject them via `paperThemeCss(mode)` (member's shared `theme`:
light = day, dark = night, auto = device). `app/paper.css` (scoped to
`html[data-paper]`) adds the faces (Bodoni Moda titles/dateline/wordmark,
Source Serif 4 headings/figures, Libre Franklin labels/tables — OFL texts in
`app/fonts/paper/`), hairline/double rules, and kills gradients, glow and
shadows.

- In the paper, the gray-600/700/800 vars are **hairlines** (they're mostly
  borders). `bg-gray-600/700/800` and `text-gray-600` are re-pointed to paper
  fills / an AA ink by a generated block at the bottom of paper.css — a NEW
  variant (e.g. `group-hover:bg-gray-800`) needs a rule there.
- Denim (`--brand`) is the only accent; red/green (`--up`/`--down`) only for
  up/down; `--caution` (ochre) only for risk bands. In inline SVG use
  `style={{ stroke: 'var(--up)' }}`, never hex. `lib/paper.test.ts` guards AA.

## Deploys

`main` = production (markets.feedcast.news). Push → GitHub Actions →
Cloudflare Workers (OpenNext). The engine deploys separately with
`wrangler deploy` from `markets-engine/`.

## Retirement (public closure)

`lib/retirement.ts` holds `MARKETS_CLOSES_AT` — the one line to change the
date. Until then every (root) page shows `RetirementBanner`; after it, root
`middleware.ts` (edge — deliberately not `proxy.ts`, whose Node runtime is
experimental on OpenNext) serves `/closed` to everyone but the power user and
410s their APIs / server actions. Cron, health and `/api/export` (member's own
rows via the session client, 30-day grace) stay reachable. Check the
post-closure app locally with `MARKETS_FAKE_NOW=<ISO date> npm start`.
