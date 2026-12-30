# Can ordinary links feel instant?

Yes, for previously visited static HTML. A fresh HTTP cache hit avoided the request in all three engines.
Hover also helped on a first visit in two engines. It could double the work or show stale data on dynamic pages.
Keep [prefetch opt-in](../research/navigation-prefetching.md) and keep the existing pages on ordinary navigation.

## What we measured

Playwright 1.61.0 on macOS, Chromium 149, Firefox 151 and WebKit 26.5, headless on HTTP loopback.
A disposable index linked to four 8 KB articles. Each article request waited 0, 30, 150 or 300 ms before responding.
This simulated response delay, not bandwidth, TLS, radio conditions or a real mobile device.

Medians of three fresh contexts per case, in milliseconds from the click event to the second animation frame
after the destination heading was in the DOM. This approximates visible content, not time to interactivity.
The pointer crossed one other link for 25 ms, rested on the target for 350 ms, then pressed for 55 ms.
Hover inserted a link prefetch after 80 ms unless the pointer left. Warm means another normal click, not Back.
All three columns per engine used `private, max-age=60`.

| Delay | Chromium cold / hover / warm | Firefox cold / hover / warm | WebKit cold / hover / warm |
| ----- | ---------------------------- | --------------------------- | -------------------------- |
| 0     | 24 / 26 / 19                 | 34 / 41 / 33                | 21 / 23 / 34               |
| 30    | 44 / 23 / 22                 | 67 / 35 / 35                | 54 / 45 / 20               |
| 150   | 166 / 23 / 25                | 183 / 36 / 33               | 171 / 173 / 19             |
| 300   | 314 / 31 / 27                | 337 / 33 / 31               | 322 / 322 / 19             |

The fast hover cases moved the request before the click. Only the warm visit removed the request across all engines.
WebKit made no advance link request in this fixture. Don't infer Safari behavior from Playwright WebKit.

## When did it cost more?

- Immediate hover fetched two articles in Chromium and Firefox. The short delay avoided the crossed link.
  Prefetching all visible links fetched four for one click. The three unused responses totaled 24,831 body bytes per run.
- At 300 ms delay with just 80 ms over the target before pressing, the delayed hint was still in flight.
  Chromium took 253 ms from click with one request; Firefox took 337 ms with two requests for the target.
  One WebKit run stalled near the end; the three short-hover cases were repeated in a fresh process.
- At 150 ms delay, pointer down cut Chromium to 107 ms. A synthetic tap with a touch-start hint took 165 ms.
  Firefox made two requests for each of those strategies. A low-priority fetch after hover didn't fix WebKit:
  it made two requests for the fresh article instead of one.
- With an ETag and `private, no-cache`, a normal second click got a 304, no article bytes and almost the full wait:
  163 / 188 / 168 ms. With `no-store`, immediate link prefetch in Chromium and Firefox fetched the target twice.
- Moderate speculation rules took 24 ms for fresh HTML in Chromium. Eager also fetched the crossed link.
  Neither Firefox nor WebKit prefetched under these rules here. No prerender activation was observed, even with a longer hover.
  That doesn't measure the speed of an activated prerender.

## What broke with real data?

We also instrumented the [test server](../../tests/browser/server.ts) in a disposable copy with production asset settings.
We counted requests outside the router and SELECT calls at the libSQL client. No request interception:
[Playwright routing disables HTTP caching](https://playwright.dev/docs/api/class-page#page-route).

- Increment, follow Home, increment in another tab, then click Counter.
  Stock navigation read SQLite once and displayed 2. With 60 seconds of private freshness the next trial started at 2,
  advanced to 3 and 4, then showed **2** in Chromium and Firefox with no read. The gallery likewise missed the new row.
  WebKit requested both pages again. The mutations posted to fragment URLs, not the page URLs.
- In Chromium, add a moderate prefetch rule for Counter only. Hover until the server sees the GET,
  change the count in another tab, then click. The document showed 6 instead of 7.
  Repeating with `Cache-Control: no-store` on the GET showed **7 instead of 8**.
  A speculative navigation can use an earlier response without a fresh authorization or data check at click time.
- Back after another tab incremented the count restored the old DOM in Chromium (`pageshow.persisted` was true).
  Firefox showed an old count without a request but didn't report a persisted restore. WebKit made a new request.
  After sign-out or revocation, Back reached sign-in; after switching users it showed the new account in all three runs.
  Playwright doesn't support reliable bfcache testing. We removed Chromium's default disable flag and observed
  `pageshow` from inside the document. These observations aren't a privacy guarantee.
- With JavaScript off, ordinary links still rendered the server count. No hint was required.

## When does the data arrive?

We compared direct SSR, a prefetched SSR snapshot and a prefetched page with a separate HTMX read on load.
The disposable variants used the real counter, one uploaded image and a test login. Only synthetic accounts were used.
For each engine and delay above, we used a fresh context, warm shared assets and distinct destination URLs.
We inserted the link hint one simulated delay plus 170 ms before clicking, then repeated the visit without a hint.
This tests a completed prefetch, not how often users hover long enough.

At 150 ms per request, milliseconds from click to the first animation frame with the page / with the count:

| Counter variant         | Chromium  | Firefox   | WebKit    |
| ----------------------- | --------- | --------- | --------- |
| Direct SSR              | 161 / 161 | 164 / 164 | 159 / 159 |
| Prefetched SSR snapshot | 22 / 22   | 10 / 10   | 157 / 157 |
| Shell plus HTMX         | 19 / 179  | 11 / 178  | 161 / 325 |

One observation per cell, not a speed guarantee. We checked the DOM, not pixels on screen.
The snapshot was fast because it moved the database read before the click.
A repeat visit skipped the read entirely, even though the count could have changed.
The shell took two requests instead of one on first visit (755 vs 682 uncompressed body bytes in this fixture).
A repeat visit fetched only the fragment. Both shell visits read SQLite once, after navigation.
The shell demonstrates how to show navigation early, not how to speed up a query.

The gallery shell delayed the first loaded image to 334 / 328 / 484 ms vs 318 / 323 / 326 ms with direct SSR.
The account shell delayed the signed-in result to 179 / 178 / 325 ms vs 160 / 163 / 160 ms.
Keep those reads in the page request. Prefetching the full account snapshot would have run two SELECTs before a click
in Chromium and Firefox and risked reusing personal data.

In the [working example](../research/navigation-prefetching.md), hovering over Counter caused zero database reads.
Changing the count before clicking showed the new value. Back was different:
Chromium restored an earlier count, missed an upload and even displayed the previous email after remote revocation.
The [restore handler](../../src/features/prefetch/scripts/refresh-on-restore.ts) hides stale content and reloads
these read-only pages on a persisted restore. Don't copy a whole-page reload onto a form with unsaved edits.
We repeated Back after increment, upload, logout, account switch and revocation in all three engines.
The new pages showed the updated data and session status. A missing script can still leave an old status on Back,
so the example doesn't include email or other identifying data. It asks Better Auth not to refresh the session.
A two-day-old session kept its expiry and sent no new cookie. Better Auth can still clean up an expired session.

## Deployment and watcher checks

With a warm production page, another navigation fetched none of the three shared assets.
Changing `VERSION` fetched CSS and the app bundle but originally missed HTMX.
[The layout](../../src/frontend/layouts/BaseLayout.tsx) now versions all three.
A prototype hashing each file at startup fetched only the changed CSS on a CSS-only deploy.
But a still-fresh home document linked to the previous stylesheet in all three engines.
Keep the existing release key for now. Reconsider fingerprinted filenames and retaining old files if releases get expensive.

For development, run `bun run dev` and request both generated files. Make the browser entry and input CSS longer,
wait for both watchers to finish and request the same URLs again immediately.
Compare the status, ETag and bytes against the rebuilt files, not just the browser's appearance.
With `@elysia/static` 1.4.11 and Bun 1.4.4 we saw 304 for an old validator and even 206 with the old length on a full GET.
Setting `maxAge: 0` or disabling ETags and sending `no-store` didn't refresh the plugin's retained file handle.
Opening the two watched files per request returned 200 with the full new contents.
Recheck this [development exception](../../src/router.ts) on plugin upgrades.
[HTTP tests](../../tests/http/assets.test.ts) cover the release URLs and headers, not live rebuilds.
