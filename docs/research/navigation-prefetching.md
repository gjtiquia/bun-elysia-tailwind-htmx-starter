# Should links start loading before a click?

Keep ordinary links. First make repeat visits cheap where the [freshness contract](../references/http-caching.md) allows it.
Prefetch only if a likely **first** visit is still slow enough to justify unused requests.

## Try the working example

Run `bun run dev`. Open `/prefetch` in a fresh browser context with the Network panel open and caching enabled.
Keep the log across navigations. Try throttling the network, not the server.

1. Hover over **Next: Counter** without clicking. Look for `GET /prefetch/counter`, not a count request.
   Chromium and Firefox issued the hint request in our runs. Browsers can ignore it.
2. Change the count in another tab at `/counter`. Click **Next: Counter**.
   HTMX reads `/fragments/prefetch/count` on load. If scripting is off, follow the link to the server-rendered counter.
3. Click **Previous: Static**. The browser can reuse the first page without a request, even without hover.
4. Try Images and Account. Neither link opts in. Check the gallery after an upload, or the sign-in status after logout.

The [ordered links](../../src/features/prefetch/components/PrefetchNavigation.tsx) opt in by destination,
not by where each link appears. The [browser script](../../src/features/prefetch/scripts/prefetch.ts) waits 80 ms
over a marked link and appends one `<link rel="prefetch">` per URL per document. It never handles navigation.
Leaving or pressing before the delay cancels the timer. Touch and keyboard users follow the same links without the hint.

[Static](../../src/routes/prefetch/static.tsx) and the [counter shell](../../src/routes/prefetch/counter.tsx)
accept a minute of old HTML, including navigation and asset URLs after deployment.
Keep both identical across logins. If the shared header starts showing the current user, revisit both policies.
The count, gallery and account status use `no-store` and aren't prefetch targets.
[Why a shell didn't make the data arrive sooner](../experiments/browser-navigation.md#when-does-the-data-arrive).

## Alternative: native speculation rules

In a disposable copy, disable the hover script first. Try a literal rule in the rendered HTML of a page linking to Static:

```html
<script type="speculationrules">
    {
        "prefetch": [
            { "where": { "href_matches": "/prefetch/static" }, "eagerness": "moderate" }
        ]
    }
</script>
```

This targets only the static example. The browser decides whether and when to act.
Don't broaden the match to all links. A page can read a session, refresh cookies or run expensive queries even on GET.

## Which mechanism?

- [Speculation Rules](https://developer.mozilla.org/en-US/docs/Web/API/Speculation_Rules_API) can use the browser's intent signals.
  Prefetch downloads the document into a separate, short-lived cache. It isn't a promise to revalidate on click.
  [Prerender](https://developer.chrome.com/docs/web-platform/prerender-pages) can also load subresources and execute scripts
  before activation. Account for analytics, API calls and resource costs even if the user never visits.
- [Link prefetch](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/rel/prefetch) is an HTTP cache hint.
  A crossed link, a short tap and an intentional hover have different costs.
  Don't stack both mechanisms or intercept the click. Normal navigation must work without either one.
- A manual fetch gives the application more work without guaranteeing the browser will use the response for navigation.
  Avoid building another HTML cache, history manager or router just to make the next link faster.

Our [navigation trials](../experiments/browser-navigation.md) found no single default that improved all three engines.
Keep the policy local to the example, not the shared layout. Measure unused requests before expanding it.
