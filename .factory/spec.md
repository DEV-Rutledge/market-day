# Spec: Market Day

status: approved
approved_by: Ryan, 2026-12-20 (PR #1 merged). iPhone 2-tap install is fine as long as the in-app instructions are clear. App stores only for apps that take off.
repo: DEV-Rutledge/market-day (public)
listing: Rutledge Logic Labs catalog (topic `rutledge-free` + `rutledge.json` + Release)

> This repo is public, so this file is too. Keep prospect, client and pricing details out of it.

## Who it's for

Farmers market vendors, craft fair sellers and home or cottage food sellers who work a booth for a few hours, often with no signal,
and who track sales today with a notebook, a tally sheet or a POS they pay for every month.

## User stories

- As a **vendor**, I want to tap a product once to record a sale, so that I can keep up during a rush.
- As a **vendor**, I want to see what I have left of each product, so that I know when something sells out.
- As a **vendor**, I want to tag each sale as cash or card and undo a wrong tap, so that my totals match my cash box.
- As a **vendor**, I want a summary when I pack up (total, best sellers, leftovers, cash vs card), so that I know how the day went.
- As a **vendor**, I want to compare market days, so that I know what to bring and how much.
- As a **vendor**, I want it to work with no signal and no account, so that it never fails me at the booth.
- As a **vendor**, I want to export my sales to CSV and back up my data, so that I can do my books and never lose a season.
- As **Ryan**, I want it listed on Labs with a Download, so that vendors can host it themselves and I can offer setup help.

## Screens

```
 1. Products            2. Start day            3. Sell (main)              4. Summary
┌──────────────┐      ┌──────────────┐      ┌───────────────────────┐   ┌──────────────┐
│ Sourdough $8 │      │ Market name  │      │ Downtown · $412 · 37  │   │ Total  $412  │
│ Honey    $12 │  →   │ Date (today) │  →   │ [Sourdough $8]  6 left│ → │ Cash $160    │
│ Jam       $7 │      │ Start counts │      │ [Honey    $12] 11 left│   │ Card $252    │
│ + Add        │      │ [Start]      │      │ [Jam $7]  SOLD OUT    │   │ Best: Honey  │
└──────────────┘      └──────────────┘      │ (Cash)(Card)  [Undo]  │   │ Left: 6, 0.. │
                                            │ [End day]             │   │ [CSV] [Done] │
                                            └───────────────────────┘   └──────────────┘
 5. History: list of past days, totals, and a side-by-side of any two days.
 6. Settings: backup (JSON export/import), clear data, about + "want this set up? Rutledge Logic".
```

### Rules

- Payment toggle sits above the product grid and stays on the last choice (cash by default). A sale records the method selected at the time.
- One tap = one sale of qty 1. A "Quantity for next tap" stepper above the grid records more than one, then resets to 1. (Built instead of long-press: easier to find and works with screen readers.)
- Counts are optional. A product with no start count shows no "left" number and never shows SOLD OUT.
- Selling past zero is allowed (miscounts happen), and the count shows as a negative number in warning style.
- Undo removes the most recent sale of the open day. It can be pressed repeatedly.
- Prices are snapshotted on each sale, so editing a price later never changes past days.
- Only one day can be open at a time. An open day survives closing the app or a phone restart.
- Money is stored in integer cents. No floats.

## Data (IndexedDB, on the device only)

| store      | fields                                                                                                                           |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `products` | id, name (1 to 40 chars), priceCents (0 to 1,000,000), color, active, sortOrder                                                  |
| `days`     | id, date, marketName (0 to 60 chars), startedAt, endedAt or null, startCounts { productId: qty }                                 |
| `sales`    | id, dayId, productId, productName, qty, priceCents, method (`cash` / `card` / `other`; Other covers Venmo, Cash App, checks), at |

- Backup is a versioned JSON file, validated with zod on import. A bad file is rejected with a plain message and changes nothing.
- The app asks the browser for persistent storage (`navigator.storage.persist()`), and reminds the vendor to back up after every 5 days ended.
- CSV export: one row per sale (date, market, product, qty, unit price, total, method, time), plus a day summary CSV.

## Privacy

- No accounts, no server, no analytics, no cookies, no network calls after the app loads. Data never leaves the phone unless the vendor exports it.
- This is the main selling point, so it's tested: the e2e suite fails on any request to another origin.

## Platform and stack

- Static web app that installs to the home screen and works offline (PWA with a service worker that caches the whole app).
- Vite, React, strict TypeScript, Tailwind, zod, Dexie (IndexedDB). Vitest for logic, Playwright for e2e. npm.
- Why not Next.js (the Labs stack): the app has no server and must run from a zip on any static host, so a plain Vite build is simpler and smaller.
- Hosted free on Vercel at `marketday.rutledgelogic.com` (decided; the DNS record is a human step).
- Download: `market-day.zip`, the built `dist/` folder, attached to each GitHub Release by a workflow.

## Getting it onto a phone (must be near one tap)

Decided by Ryan: hosted plus download, and installing must be dead simple for a vendor.

```
Vendor opens marketday.rutledgelogic.com (link, QR code on Labs, or a flyer)
        │
        ├── Android (Chrome, Samsung): big [Install Market Day] button → one tap, icon on home screen
        ├── iPhone/iPad (Safari): Apple allows no install button for web apps, so the app shows a
        │     short picture guide: Share → Add to Home Screen (2 taps). Shown once, can be dismissed.
        └── Any phone: the app also works right in the browser tab, offline after the first visit.
```

- The install prompt appears on the Products screen after the vendor adds a first product, not on first load.
- A true one-tap install from an app store (Play Store, App Store) is possible later by wrapping this same app, but it costs store fees and review time. Out of scope for v1.
- The zip download is for people who want to host it themselves. Phones never need it.
- Labs follow-up (separate PR in the Labs repo): add an optional `app_url` field to `rutledge.json` so the card shows an **Open app** button next to Download.

## Brand and UX

- Rutledge Prism, light by default, Space Grotesk self-hosted.
- Built for outdoors and gloves: product buttons at least 64px tall, text at least 18px, high contrast (WCAG AA at minimum, AAA for totals).
- No sideways scroll at 360 and 390px. Works one-handed on a phone; tablet shows more columns.
- Voice: first-person Ryan in the About screen, plain words everywhere else.

## Listing (`rutledge.json`)

```json
{
  "name": "Market Day",
  "type": "app",
  "pitch": "Tap-to-sell tally for farmers market and craft fair booths. Works offline, no account, your data stays on your phone.",
  "screenshot": "docs/screenshot.png",
  "download": "market-day.zip",
  "tags": ["farmers-market", "vendors", "offline", "sales"]
}
```

## Out of scope (v1)

Card processing, accounts or sync, several devices on one booth, taxes, receipts, inventory across days, translations.

## v1.1: before the market (added 2026-12-20)

Ryan's call: instead of a separate Quick Market Builder app, its two missing pieces go into Market Day.

**Make a post.** Pick up to 3 photos, tick what's on the table, and get a 4:5 picture plus a caption.
Share opens the phone's share sheet; Save picture and Copy words always work as a fallback.

- Sold-out products start unticked when a day is open.
- The picture is drawn on the phone. Photos aren't uploaded or stored, and the app never posts by itself.
- The picture shows up to 10 products, then "and N more at the table". The caption lists them all.

**What to bring.** For one market, the average sold over the last 3 days there, rounded up.

- A sold-out day counts as a quarter more than was brought, because the real demand is unknown. The screen says so.
- It shows the last result for each product, including when it sold out.
- A product with no past sales there shows a dash, never a guess.

Still out of scope: posting automatically (needs accounts, a server and Meta's app review), and printed price signs (Honor Stand has them).

## Evidence

Unit tests (money math, undo, counts, CSV, backup import), Playwright e2e including an offline run (sell, end day, export with the network off)
and a no-third-party-requests check, screenshots at 390 and 1280, a contrast report, green CI and secret scan.

## Decisions (Ryan, 2026-12-20)

1. Name: Market Day, repo `market-day`.
2. Payment methods: Cash, Card, Other.
3. Hosted at `marketday.rutledgelogic.com` plus the zip download. Installing must be near one tap (see "Getting it onto a phone").
