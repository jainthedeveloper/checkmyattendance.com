# CheckMyAttendance

An attendance calculator for college students, at [checkmyattendance.com](https://checkmyattendance.com).

Most attendance calculators online handle one subject at a time: you type in how many classes you attended, it prints a percentage, and that's it. That isn't how attendance actually works — you have six or seven subjects, each with its own count, and the one that puts your exam eligibility at risk is rarely the one you're worried about. This tracks all of them at once and tells you, per subject, how many classes you can still miss or how many you need to attend to get back above your target.

## What it does

- Tracks every subject in your timetable side by side, with a combined percentage across all of them.
- Lets you set the target your college requires — 60% through 90%, defaulting to 75% since that's the most common cutoff.
- For each subject, shows either how many classes you can safely miss while staying at or above the target, or how many you need to attend to get back to it.
- One-tap "attended" / "missed" buttons so you can update it walking out of a lecture.
- Saves to `localStorage`, so your subjects are still there next visit. No account, no login.

## The math

Two numbers do the real work. With `present` classes attended out of `total` held, and a target `t` percent:

**Classes you can safely miss** is the largest `n` where `present / (total + n) >= t/100`, which solves to `floor(present * 100 / t) - total`.

**Classes you need to attend** is the smallest `n` where `(present + n) / (total + n) >= t/100`. Writing `g = t/100`, that's `ceil((g * total - present) / (1 - g))`.

Both are floored at zero, and both carry a small epsilon to stop floating-point drift from turning an exact `75.0%` into `74.999%` and reporting one more class than you actually owe. `t >= 100` is special-cased, since the second formula divides by `1 - g`.

## Stack

| | |
| --- | --- |
| Framework | [Astro](https://astro.build) 7, fully static (`prerender = true` on every page) |
| Styling | Tailwind CSS 4, via the Vite plugin rather than the Astro integration |
| Type | [Geist](https://vercel.com/font), self-hosted from `public/fonts` |
| Hosting | Cloudflare Workers static assets, deployed with Wrangler |
| Language | TypeScript |

**Why Astro:** the site is seven pages of mostly static marketing content plus one interactive page. Shipping a React or Vue runtime to render a table of number inputs would be more framework than the problem needs. Astro renders everything to HTML at build time, and the calculator is a single inline `<script>` of plain TypeScript — no hydration, no client-side router, and the whole page is interactive as soon as it paints.

**Why no framework on the calculator:** the tricky part of the UI is that the table re-renders while you're typing in it. A naive full rebuild on every keystroke blows away focus and cursor position. The code splits this into `paintRow` (touches only the derived percentage and status cells, never the inputs) and `build` (full rebuild, only on add/remove/first load). That distinction is the reason typing in the table feels normal, and it's the part worth reading if you're reading anything.

**Why Tailwind 4 via the Vite plugin:** Tailwind 4 does its config in CSS rather than a JS config file, so the Astro integration adds a layer with nothing left to do. The design tokens — spacing scale, type scale, and semantic color roles like `ink`, `body`, `mute`, `canvas`, `hairline` — are all defined as custom properties in `src/styles/global.css`, which is also what makes the dark theme a matter of reassigning a dozen variables.

## Running it locally

Requires Node 22.12 or newer.

```sh
git clone https://github.com/<your-username>/checkmyattendance.com.git
cd checkmyattendance.com
npm install
npm run dev
```

The dev server comes up on `localhost:4321`.

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server with HMR |
| `npm run build` | Static build into `dist/` |
| `npm run preview` | Serve the built output locally |
| `npm run cf:dev` | Build, then serve through Wrangler — use this to check redirects and the 404 handler, which the Astro preview server doesn't model |
| `npm run deploy` | Build and deploy to Cloudflare |

No environment variables are needed to run or build the site. `.env.example` documents Firebase keys for an optional sync feature that isn't wired up yet — see below.

## Project structure

```
src/
├── components/
│   ├── marketing/    NavBar, Footer, FaqAccordion, MeshGradient
│   └── ui/           Button, Card, Badge, icons, ThemeToggle, InstallButton
├── layouts/
│   ├── Layout.astro          <head>, meta tags, theme script, SW registration
│   └── MarketingLayout.astro Layout + NavBar + Footer
├── lib/
│   └── firebase.ts   Not currently used — see below
├── pages/            index, calculator, about, contact, privacy-policy,
│                     terms, 404, 500
└── styles/
    └── global.css    Design tokens and base styles
```

The theme toggle runs as a blocking inline script in `<head>` rather than after hydration. That's deliberate: reading the stored theme after first paint gives you a white flash before the page goes dark, which is worse than the few milliseconds of blocked parsing.

Both the landing page and the calculator emit JSON-LD — `WebApplication` and `FAQPage` — since the FAQ content is genuinely the kind of thing search engines surface directly, and the site lives or dies on organic search.

## Not done yet

- **Cross-device sync.** `src/lib/firebase.ts` has working Google sign-in and Firestore read/write helpers, but nothing imports it and the calculator is still `localStorage`-only. The module is written so the app degrades gracefully when the keys are absent (`firebaseEnabled` gates everything), but the actual wiring into the calculator page — merging local and cloud state, handling the case where both have diverged — is the unfinished part.
- **The service worker is a no-op.** `public/sw.js` registers and claims clients but passes every request straight through to the network. It exists so the site meets the installability criteria for the "Add to home screen" prompt. There's no offline caching behind it yet, which is a little dishonest to the "works like an app" claim on the landing page and is the next thing worth fixing.
- **No tests.** The two attendance formulas are the only real logic in the project and they're pure functions of three numbers, which makes them close to the ideal case for unit tests. They don't have any.

## License

MIT.
