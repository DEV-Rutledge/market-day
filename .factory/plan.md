# Plan: Market Day v1

spec: .factory/spec.md (approved 2026-12-20)
delivery: one PR (`build/v1`), one commit per slice, because Ryan asked for all slices in one go. Each slice still ends green.

## Layout

```
src/
  lib/money.ts          cents math and formatting
  lib/schema.ts         zod schemas (backup file, form input)
  db/db.ts              Dexie database (products, days, sales)
  services/             all business logic, no React
    products.ts           add, edit, archive, reorder
    days.ts               start, sell, undo, end, open day
    summary.ts            totals, best sellers, leftovers, compare
    csv.ts                sales and summary CSV
    backup.ts             export and import (zod-validated)
  ui/                   React screens and components, thin
  pwa/install.ts        install prompt (Android) and iOS guide logic
tests/unit              Vitest (fake-indexeddb)
tests/e2e               Playwright (phone 390, desktop 1280, offline, no third-party requests)
```

## Slices

| #   | Slice                                                                                                                                                                    | Done when                                                                                 |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| 1   | Scaffold: Vite, React, strict TS, Tailwind with Prism tokens, Space Grotesk self-hosted, ESLint, Prettier, Vitest, Playwright, CI, secret scan                           | lint, typecheck, test, build, e2e smoke all green                                         |
| 2   | Data and products: Dexie stores, money math, product services and screen                                                                                                 | unit tests for money and products; add/edit/archive product in e2e                        |
| 3   | Sell: start day, tap-to-sell, payment toggle, counts, undo, open day survives reload                                                                                     | unit tests for sell/undo/counts; e2e sell flow                                            |
| 4   | Summary, history, CSV, backup                                                                                                                                            | unit tests for summary, CSV, backup import rejecting bad files; e2e end day + export      |
| 5   | Offline and install: PWA service worker, manifest and icons, Android install button, iOS guide, release workflow (`market-day.zip`), `rutledge.json`, screenshot, README | e2e offline run, no-third-party-requests check, screenshots 390 and 1280, contrast report |

## Human steps (Ryan)

1. Merge the build PR.
2. Vercel: Add New Project, import `DEV-Rutledge/market-day`. Framework preset: Vite. No env vars. Turn **off** Vercel Web Analytics for this project (the app promises no analytics).
3. Vercel Domains: add `marketday.rutledgelogic.com`, then the DNS record at Hostinger (same as labs).
4. GitHub: add the topic `rutledge-free` to the repo (About gear; on a phone use Safari's Request Desktop Website). Releases need nothing: the `release` workflow publishes `v<version>` with `market-day.zip` when main has a new package.json version.
5. Check it appears on labs.rutledgelogic.com within an hour.

## Risks

| Risk                                           | Mitigation                                                                       |
| ---------------------------------------------- | -------------------------------------------------------------------------------- |
| Vendor loses data (cleared browser, new phone) | persistent storage request, backup reminder every 5 days, JSON backup and import |
| iPhone users can't find install                | picture guide shown in-app on iOS Safari, plus a How to install page             |
| Service worker serves a stale app forever      | auto-update on next launch, version shown in Settings                            |
| Money rounding                                 | integer cents everywhere, unit tested                                            |
| A privacy claim that isn't true                | e2e fails on any request to another origin; no analytics                         |
