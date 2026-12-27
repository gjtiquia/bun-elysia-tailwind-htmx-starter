# Can Happy DOM replace Chromium for our interaction tests?

Not for the two interactions we most need to verify: HTMX swaps and image decoding.
Happy DOM ran the JSON button, but adding a second DOM environment for that alone didn't justify the extra setup.

## What ran

On macOS ARM64 with Bun 1.4.4, we loaded the rendered counter page into a Happy DOM 21.0.4 window.
We evaluated the starter's own scripts against a disposable local test server, not a mock implementation of HTMX.

- The vendored HTMX 4 script failed at startup with `ReferenceError: XPathEvaluator is not defined`.
  We didn't add a polyfill. We never reached a swap in that environment.
- Separately, the [JSON button](../../src/features/counter/scripts/fetch-count.ts) disabled itself and displayed the fetched count.
  Importing Happy DOM and setting up that page took about 61 ms. Three clicks took about 8, 2 and 2 ms.
- In the installed Happy DOM source, `HTMLImageElement.decode()` returned `Promise.resolve()` unconditionally.
  A stub that rejects our chosen fixture would test the error branch, not whether the browser detects a broken image.

## Where the time went

Before expanding coverage, three Playwright 1.61.0 runs took about 1.26 s each from the shell, excluding the build.
The two tests accounted for about 430 ms combined. The rest included runner, server and browser overhead.
The isolated JSON click above is not equivalent to either complete browser test.

With the expanded suite, one local run of `bun run test:browser` took 2.10 s including the build.
Playwright reported 1.2 s, with individual tests taking 77 to 266 ms. The separate `bun test` run took 284 ms.
These are local observations, not performance budgets.

## When to retry

Revisit if a newer DOM implementation supports the missing behavior or isolated script tests dominate the suite.
Time the build, runner and interactions separately. Use the same inputs in both environments:

- Run the [counter interaction](../../tests/browser/counter.browser.ts), including an HTMX swap and JSON failure followed by retry.
- Try a corrupt PNG and a valid one. Check the [upload](../../tests/browser/images.browser.ts) preserves the original list node.
  Checking only the final HTML would miss a full gallery replacement.
