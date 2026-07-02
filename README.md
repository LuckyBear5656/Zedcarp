# Carpool PWA

A installable, offline-capable Progressive Web App for ride-sharing, modeled on the
functionality of [carpool.lv](https://carpool.lv): post a ride as a driver ("offering
seats") or as a passenger ("looking for a ride"), search a live route board by city,
date, and seat availability, and manage the rides you've posted.

## What's inside

- `index.html` — app shell (header, hero, search/filter, departure-board list, post form, my-rides view)
- `styles.css` — design tokens for light/dark themes, light-green accent
- `app.js` — all app logic: theming, filtering, posting, storage, install prompt, offline banner
- `cities.js` — the Latvian city list (matches carpool.lv's location selector)
- `manifest.json` — PWA manifest (installable, standalone display, shortcuts)
- `service-worker.js` — offline caching of the app shell
- `icons/` — app icons (regular + maskable, generated for the route/pin mark)

## Running it locally

PWAs need to be served over HTTP(S) — opening `index.html` directly with `file://`
will work for layout but service worker / install prompts won't register. From this
folder:

```bash
python3 -m http.server 8080
# then open http://localhost:8080
```

## Deploying

Upload the whole folder as-is to any static host (Netlify, Vercel, GitHub Pages,
Cloudflare Pages, or your own server). It needs to be served over HTTPS in production
(localhost is exempt) for the service worker and "Add to Home Screen" prompt to work.

## Data model

There's no backend — rides live in the browser's `localStorage`, seeded on first run
with sample listings so the board isn't empty. Posting a ride adds it to `localStorage`
and marks it as yours (visible under **My rides**, with a remove option). To wire this
up to a real backend, replace the `loadRides` / `saveRides` functions in `app.js` with
calls to your API, and consider adding push notifications for new matches.

## Design

- **Theme**: light and dark, toggled from the header (persisted, defaults to system preference)
- **Accent**: light green (`#3FA85C` on light, `#6FE38A` on dark), used for calls to action, the "offering seats" indicator, and the signature route mark
- **Type**: Fraunces (display/headlines), Inter (UI/body), JetBrains Mono (timestamps, seat counts, route board — a nod to departure-board schedules)
- **Signature element**: the route board list, styled like a timetable, with a dashed-line route mark used throughout (logo, ride rows, detail sheet)
