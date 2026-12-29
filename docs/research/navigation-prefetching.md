# Should links start loading before a click?

Keep ordinary links. First make repeat visits cheap where the [freshness contract](../references/http-caching.md) allows it.
Prefetch only if a likely **first** visit is still slow enough to justify unused requests.

## Try it on a static page

In a disposable copy, replace the body of [the home handler](../../src/routes/index.tsx) with:

```tsx
return new Response(String(<HomePage />), {
    headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "private, max-age=60",
    },
});
```

This example accepts a minute of old HTML, including navigation and asset URLs after deployment.
Use it only for pages that are identical across logins and safe to request without a click.
Visit Home, follow a link away, then click Home again. Check whether the second visit reaches the server.
Try a new browser context before measuring prefetch, or an earlier visit may explain the hit.

To try native document prefetch from another page, use a literal rule in the rendered HTML:

```html
<script type="speculationrules">
    {
        "prefetch": [
            { "where": { "href_matches": "/" }, "eagerness": "moderate" }
        ]
    }
</script>
```

This targets the same-origin home URL. The browser decides whether and when to act.
Don't broaden the match to all links. A page can read a session, refresh cookies or run expensive queries even on GET.

## Which mechanism?

- [Speculation Rules](https://developer.mozilla.org/en-US/docs/Web/API/Speculation_Rules_API) can use the browser's intent signals.
  Prefetch downloads the document into a separate, short-lived cache. It isn't a promise to revalidate on click.
  [Prerender](https://developer.chrome.com/docs/web-platform/prerender-pages) can also load subresources and execute scripts
  before activation. Account for analytics, API calls and resource costs even if the user never visits.
- [Link prefetch](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/rel/prefetch) is an HTTP cache hint.
  To try it instead, append a `<link rel="prefetch" href="/">` to the head after a short hover over Home.
  Cancel the pending timer on pointer leave. A crossed link, a short tap and an intentional hover have different costs.
  Don't stack both mechanisms or intercept the click. Normal navigation must work without either one.
- A manual fetch gives the application more work without guaranteeing the browser will use the response for navigation.
  Avoid building another HTML cache, history manager or router just to make the next link faster.

Our [navigation trials](../experiments/browser-navigation.md) found no single default that improved all three engines.
Keep the example in this note, not the shared layout. Revisit for a real collection of stable pages with measured traffic.
