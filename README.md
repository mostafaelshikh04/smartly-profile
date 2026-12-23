# Smartly Tech — merchant profile app

One stand, one permanent public page: each merchant gets a link (`/<username>`) that opens their
logo, description, contact buttons, social links, Google Reviews and InstaPay. Merchants edit
everything from a dashboard; the printed QR code and NFC chip never change.

React 19 + Vite + Tailwind v4 + Firebase (Firestore + Auth). Client-side SPA, no server.

## Run locally

```bash
npm install
npm run dev          # http://localhost:3000
```

## Checks

```bash
npm run typecheck    # tsc --noEmit
npm run test         # validation unit tests (node:test)
npm run build        # production build -> dist/
```

## Routes

| Route         | Purpose                                                        |
| ------------- | -------------------------------------------------------------- |
| `/`           | Landing page                                                   |
| `/login`      | Merchant sign-in / password reset / admin Google sign-in        |
| `/dashboard`  | Merchant profile, links, QR code (`?manage=<uid>` for admins)   |
| `/admin`      | Admin console: create customers, activate/deactivate, reset     |
| `/:username`  | Public merchant page                                            |
| anything else | 404 page                                                        |

## Deploying as a static site

`npm run build` produces `dist/`, which is the whole app. The build also writes:

- `dist/404.html` — a copy of `index.html`, so hosts that serve a 404 page for unknown paths
  (GitHub Pages, Firebase Hosting, S3, Surge) still boot the app for `/dashboard`, `/<username>`, …
- `dist/_redirects` — the rewrite rule Netlify and Cloudflare Pages read.
- `vercel.json` in the repo root — the same rewrite for Vercel.
- `dist/.nojekyll` — stops GitHub Pages from hiding `assets/`.

Deploying under a sub-path (e.g. a GitHub Pages project site at `/repo/`)? Build with
`VITE_BASE=/repo/ npm run build`; asset URLs and routing follow.

Nothing in the app hardcodes a domain: the QR code, the share sheet and the dashboard labels all
use `window.location.origin`, so the same build works on any host or custom domain.

## Firebase

Config lives in `firebase-applet-config.json` (project `gen-lang-client-0347757865`, Firestore
database `ai-studio-ca523310-ded9-4542-b6f2-395268c61a89`). No API key or Gemini key is needed at
runtime.

`firestore.rules` must be published to the project for writes to work. The rules changed: a logo is
now an inline `data:image/...` value on the profile document (up to ~600 KB), so `isValidProfile`
accepts it alongside empty and short `https://` values.

**Firebase Storage is not used and not required.** Logos are compressed in the browser
(`src/utils/image.ts`: longest edge 512px, WebP quality 0.8) and stored as a data URL on the
merchant's profile document, with type and size validated before the write and the 1 MiB document
limit checked in the client. That keeps the app on the free Spark plan.

## Brand

Black `#0B0B0F`, cyan `#00C2FF`, white. Cyan is a light colour, so it is used for fills, borders,
icons and highlights, never for body text on white (that is `#007A9E`) and never under white text.
Tokens are in `src/index.css` under `@theme`.

Link and app names are always English on a public profile (Instagram, YouTube, Google Reviews),
whatever the page language; the surrounding chrome follows the language toggle. Each platform
renders its real brand mark from `src/components/brandMarks.ts` (Simple Icons path data, CC0, plus
hand-drawn Google, LinkedIn and InstaPay marks). A link row shows a second line only when the value
is short and useful: a phone number, an email address or a Vodafone Cash wallet number.

## Dev-only preview build

`preview/` + `vite.preview.config.ts` build the same UI against an in-memory Firebase mock seeded
with one demo merchant, so the dashboard and admin console can be opened without signing in:

```bash
npx vite build --config vite.preview.config.ts   # -> dist-preview/
npx vite preview --outDir dist-preview
```

Open `/dashboard` after setting `localStorage.setItem('demo-auth', '1')` (or `'admin'` for the admin
console). This is never part of `dist/` and is excluded from `tsc`.
