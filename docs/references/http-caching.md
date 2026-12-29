# When can the browser skip a request?

Ask what would go wrong if the visitor saw the previous response. Include the layout, not just the main content.
A public article with a personalized header is a personalized document.

- **The same bytes are fine for a minute.** `Cache-Control: private, max-age=60` lets a browser reuse a fresh response.
  A hit can skip the request, authorization, database query and render. It can also skip finding out that something changed.
  `private` rules out shared HTTP caches. It doesn't partition one browser profile by signed-in account.
- **Check on each reuse.** `private, no-cache` permits storage but requires validation before reuse.
  Send an [ETag](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/ETag) for the selected representation.
  A matching `If-None-Match` on a GET can earn a 304 with no body. Without a validator expect another full response.
  `Last-Modified` with `If-Modified-Since` is an alternative when a timestamp with second precision identifies changes well enough.
- **Don't store this response in HTTP caches.** Use `no-store` for sensitive account pages and session responses.
  This doesn't purge earlier fresh entries. Set policy on redirects and errors too.
- **A URL always identifies the same bytes.** Use a content fingerprint in the URL and consider a long
  `public, max-age=31536000, immutable` lifetime for public assets. Keep old assets available for old documents.
  Don't promise immutability for a URL that a deployment can overwrite.

## A 304 is still a request

Authorize the request, select the right variant, then check its validator.
Use `Vary` for request headers that change the representation, e.g. `Accept-Language` for translated content.
It doesn't detect permission changes on the server.
If you render a page just to hash it, a 304 saves transfer, not rendering.
A cheap revision works only if it changes with **every** input, including shared templates and asset URLs.

A POST to one URL doesn't tell the browser which other pages it changed.
For an inventory count, consider a reusable product description and a separate live availability check.
[Stale-while-revalidate](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cache-Control#stale-while-revalidate)
allows reuse during background refresh. Refreshing the cache doesn't update the visible DOM.

## Back isn't a second link click

The [back-forward cache](https://web.dev/articles/bfcache) can resume a whole document, including JavaScript and unsaved inputs.
Check `pageshow` with `event.persisted` to identify a restore. No HTTP request is necessary.
[Even no-store isn't a portable opt-out](https://developer.chrome.com/docs/web-platform/bfcache-ccns).
If restoring stale data matters, recheck it on restore. Avoid throwing away a whole form just to refresh one field.
Always authorize the action itself, even if the page looked current a moment ago.

## How to tell what happened

Leave the browser cache enabled. Compare a cold visit, another normal link click, reload and Back separately.
Count requests at the origin as well as looking at the browser's Network panel.
A browser may display the cached 200 body after a network 304. An intermediary may answer without reaching the origin.
Change the data, sign out or switch accounts in the same profile and repeat without clearing storage.

See [MDN's HTTP caching guide](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Caching)
and [RFC 9111](https://www.rfc-editor.org/rfc/rfc9111.html).
