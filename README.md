# Market Day

A free tap-to-sell tally for farmers market and craft fair booths.
It works with no signal, needs no account, and keeps your sales on your phone.

![Market Day on a phone: the sell screen and a day summary](docs/screenshot.png)

**Use it:** open [marketday.rutledgelogic.com](https://marketday.rutledgelogic.com) on your phone.

## What it does

- Tap a product to record a sale. Cash, Card or Other, with Undo for a wrong tap.
- Optional starting counts, so you see what's left and what sold out.
- End the day for a summary: total, cash vs card, best seller, leftovers.
- See what to bring next time, based on your last few days at that market and what sold out.
- Make a "Fresh today" picture and caption from your product list, with your own photos, and share it to Facebook or Instagram.
- Compare any two market days.
- Export your sales to CSV for your books, and back everything up to a file.

## Put it on your phone

| Phone                              | How                                                                                                        |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Android (Chrome, Samsung Internet) | Open the site and tap **Install Market Day**.                                                              |
| iPhone or iPad                     | Open the site in Safari, tap **Share**, then **Add to Home Screen**. The app shows you how, with pictures. |

After you've opened it once with signal, it works offline.

## Your data

Nothing leaves your phone unless you share or save it. Post pictures are made on your phone, and your photos are never uploaded or kept by the app. No accounts, no server, no analytics, no cookies.
The test suite fails if the app ever makes a request to another website.
Because your data lives only on your phone, use **Settings → Save backup** now and then.

## Host it yourself

Download `market-day.zip` from the [latest release](https://github.com/DEV-Rutledge/market-day/releases/latest),
unzip it, and put the files at the root of any HTTPS static host (Netlify, Vercel, GitHub Pages with a custom domain, your own server).
It has to be the root of a domain or subdomain, and HTTPS is required for offline mode and installing.

## Develop

```bash
npm install
npm run dev          # local dev server
npm run lint && npm run typecheck && npm test && npm run build
npm run test:e2e     # Playwright, phone and desktop sizes, including an offline run
```

Stack: Vite, React, strict TypeScript, Tailwind, zod, Dexie (IndexedDB), vite-plugin-pwa. Plan and spec live in `.factory/`.

---

Built by Ryan at [Rutledge Logic](https://rutledgelogic.com). Want help setting it up, or something built for your business? Get in touch there.
MIT licensed.
