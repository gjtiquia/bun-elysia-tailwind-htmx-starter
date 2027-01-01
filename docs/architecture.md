# Extending the examples

[Startup](../src/index.ts) configures storage, email, authentication and the database.
Name factories for the action and variables for the result: `const authConfig = createAuthConfig(port, origins)`.
The [server](../src/features/server/dev-hosts.ts) builds dev URLs for each [port candidate](../src/features/server/listen.ts).
Startup prints the listener URLs and passes the same development origins to auth.
In production the listener is on loopback, but auth uses the public HTTPS origin.
[Authentication](authentication.md) covers local mail and production setup.
Read required settings with [requiredEnv](../src/lib/env/index.ts) there. Pass typed values to constructors, not `process.env`.
Missing or blank required settings throw. For database and server failures, log the error and exit at the call site.

## Pass dependencies to routes

[Startup](../src/index.ts) builds [Services](../src/router.ts). Pass the same object through routers to HTTP handlers.
Match service types and factories: `ChatService` and `createChatService()`.
Keep `Async` last (`createDatabaseServiceAsync`) and field names short (`services.db`).
Even for one dependency, the [router](../src/routes/fragments/counter/_router.ts) calls `increment.POST(services)`.
The [handler](../src/routes/fragments/counter/increment.tsx) calls `incrementCountAsync(services.db)`.
Give features and components only what they use. Handlers like `health.GET()` need nothing.

Order handler parameters as `request`, `services`, `inputs`. Omit any you don't need.
Use the native `Request`. Group [route-specific values](../src/routes/api/images/%5Bid%5D.ts) in one `inputs` object.
Keep Elysia's context in `_router.ts`. Pass validated bodies directly as `inputs` instead of parsing the request again.

## Follow a click

[Counter](../src/features/counter/components/Counter.tsx) renders the initial value.
`Click me` asks HTMX 4 for [replacement HTML](../src/routes/fragments/counter/increment.tsx).
`Fetch JSON` uses [a browser script](../src/features/counter/scripts/fetch-count.ts) to display an independent
[API snapshot](../src/routes/api/count.ts). Both use the same [service](../src/features/counter/service.ts).
[Why two paths?](adr/0001-html-and-json.md)

- Start with native HTML, then declare HTMX requests on the relevant controls. Use `fetch` when a script needs JSON.
- Keep server TSX and Tailwind in feature `components/`, browser behavior in `scripts/` with matching `data-js-*` hooks.
  Wire scripts in [the browser entry](../src/frontend/scripts/index.ts). Initialize only when the page has the relevant hook.
  [Image preview](../src/features/images/scripts/image-preview.ts) initializes each replacement form on `htmx:after:init`.
  The file picker has no name. Only the [processed file](README.md#image-uploads) enters the request via `formdata`.
- Load data at the smallest independently rendered component.
  [Gallery](../src/features/images/components/Gallery.tsx) loads the list.
  The [upload form](../src/features/images/components/ImageUploadForm.tsx) replaces itself, including on errors.
  On success the [handler](../src/routes/fragments/images/upload.tsx) also sends an HTMX 4 partial.
  It prepends one `GalleryItem` from the inserted row without querying or replacing the rest of the list.

## Add a feature

Keep the top level of `src/` stable. Add application capabilities under `src/features/<name>/`,
including ones without a UI like [server startup](../src/features/server/).
Reserve [src/lib/](../src/lib/README.md) for explicitly approved portable packages like [resend-email](../src/lib/resend-email/).

Start with the [counter service](../src/features/counter/service.ts). A feature's `service.ts` exposes operations to handlers
and components. It can query Drizzle directly. Keep HTTP status codes, headers and response selection in the routes.
For queries and transactions, see [what works with `Promise.all` and what fails](../src/db/tests/drizzle.test.ts).

- Inline small, single-use schemas in the router. Give larger ones a named constant in the same file.
  Extract a feature `model.ts` when multiple routes share a contract. Don't repeat the database schema.
  The [image service](../src/features/images/service.ts) still checks the contents, even when called without HTTP.
- Extract independently testable rules under a specific name, like [image-format.ts](../src/features/images/image-format.ts).
  Leave simple queries with the operation that needs them.

Keep **all application tables** together in [src/db/schema.ts](../src/db/schema.ts).
Group related declarations there, not in separate schema modules or feature folders.
The [auth service](../src/features/auth/service.ts) maps `userTable`, `sessionTable` and the other exports to adapter names.
[ESLint](../eslint/database/schema-tables.config.ts) restricts SQLite table builders, not queries or disposable test tables.

## Error handling

Use [Result examples](../src/lib/try-catch/index.test.ts) when a caller needs to act on a failure.
Check `error` before using `data`: zero can be a success. Use `undefined` or `null` for ordinary absence.
If there's nothing to return on success, an `Error | null` can suffice, as in [file cleanup](../src/lib/bun-storage/index.ts).

- Distinguish failures when the caller responds differently. The [image service](../src/features/images/service.ts)
  returns `"invalid-image"` or the original `Error`. The [handler](../src/routes/fragments/images/upload.tsx)
  chooses HTTP status and user feedback.
- Return failures directly from application code. Call functions like [validateDatabaseAsync](../src/db/validate-database.ts)
  directly and check their returned error. Don't throw just to catch it in the caller.
- Use `tryCatchSync(() => ...)` and `tryCatchAsync(() => ...)` to handle throwing platform and library APIs.
  Start the operation inside the callback so the wrapper catches both immediate throws and promise rejections.
  Both wrappers return failures as `Error`. Narrow the error or construct a domain failure for your own `Result<T, E>`.
- Group calls that share failure handling. Check sooner if you need to recover, clean up or stop before the next step.
  Instead of `return tryCatchAsync(...)`, destructure `{ data, error }`, handle failure first and return success last.
  Don't wrap a `Result` in another `Result`.
  If upload cleanup fails, log that failure separately and return the original database error.
- [Drizzle commits when a transaction callback returns](../src/db/tests/drizzle.test.ts), even if it returns an error value.
  Throw inside the callback when rollback is required. Handle the rejection outside the transaction.

### Report failures

- Use [logger](../src/lib/logger/index.ts) for lasting server diagnostics.
  Use `console` for temporary debugging, browser diagnostics and direct output like a CLI prompt or the local mailbox URL.
  [Log an operational failure](../src/routes/fragments/images/upload.tsx) once, where you handle it:
  `logger.error("Image upload failed", error)`. Pass the original error. If propagating it, let the caller log it.
- Keep expected rejections quiet. Return a safe message, not the underlying exception.
  The [router](../src/router.ts) logs unexpected throws and rejections, not returned error values or explicit 500 responses.
  Only `NODE_ENV=development` lets Elysia show unexpected error details to clients. Don't expose the dev server publicly.
- [Force the failure](../tests/http/errors.test.ts) and check both the response and the diagnostic.
  [Environment tests](../tests/http/errors.test.ts) exercise the same endpoint with different router settings.
  [Read the logs](operations.md) for request history, error codes and stack frames.

## Add a route

Start at [router.ts](../src/router.ts). Apart from static assets, choose one of three routers by what the caller needs.
Don't mount a fourth feature router alongside these:

- [Pages](../src/routes/_router.ts) are GET-only destinations. Render a full document or redirect the visitor.
  Link new pages in [Navigation](../src/frontend/components/Navigation.tsx).
- [Fragments](../src/routes/fragments/_router.ts) under `/fragments` return partial HTML for HTMX, never a full page.
- [API](../src/routes/api/_router.ts) under `/api` is the default for everything else, including native form actions.
  Return data, files, redirects or empty responses, never HTML.

Name pages for destinations and APIs for resources. For fragment reads, name the UI being requested.
For mutations, name the action: `POST /fragments/counter/increment` or `POST /fragments/images/upload`.

Mirror URLs under `src/routes/`. Compose routers with `.use()` and give each child only its own `prefix`.
Keep the HTTP verb as the handler name. Put the action in the URL and the response type in the route tree,
not in function names like `VERIFY` or `GET_JSON`.

- [GET /account](../src/routes/account.tsx) and [GET /sign-in](../src/routes/sign-in.tsx) use
  [getSessionAsync](../src/features/auth/session.ts) to render or redirect, preserving session refresh headers.
- When a library owns the HTTP API, [mount its handler](../src/routes/api/auth/_router.ts) in the appropriate child router.
  The [official client](../src/features/auth/scripts/auth-client.ts) uses Better Auth's `/api/auth/*` directly.
  For an application-owned POST from a native form, return a 303 from the API to a GET page.
- Keep only routers and endpoint files under `src/routes/`. Put shared behavior with its feature.
  [Route checks](../eslint/routes/) cover handler exports, registrations, child prefixes and common response mistakes.
  Verify the rendered response in HTTP tests. Lint cannot follow arbitrary wrappers.
  See [the counterexamples](experiments/route-boundaries.md).

For example, [the images API](../src/routes/api/images/_router.ts) declares `/images`, not `/api/images`.
Reserve `.group()` for routes defined together inline.
Nested [routers](../src/routes/fragments/_router.ts) default-export `function router`. Let Elysia infer callback types.
Import handler modules as namespaces, e.g. `import * as upload from "./upload"`.
The [upload router](../src/routes/fragments/images/_router.ts) checks that `body.image` is a file before calling `upload.POST`.
Handlers choose the response; components own markup.
[HTMX 4 swaps error responses](https://four.htmx.org/migration-guide-htmx-4/#error-responses-swap) by default.
Keep the HTTP error status and return HTML that fits the same target. Use `hx-status` only to change the swap behavior.
For example, the [upload route](../src/routes/fragments/images/_router.ts) keeps Elysia's 400 for parsing and 422 for validation.
The handler returns a retry form with 422 for invalid images or 500 if saving fails.
We borrow [Elysia's service and model roles](https://elysiajs.com/essential/best-practice.html)
but keep controllers under `src/routes/` so the directory shows the HTTP surface.
Define the named page component below `GET` in the same file, as in [Images](../src/routes/images.tsx). Export only `GET`.
Keep feature components, layouts and scripts with their feature.
[Frontend](../src/frontend/) holds the shared layout,
navigation, browser entry, CSS and public assets.
Use named exports outside routers and suffix async helpers with `Async`.

## Check the change

Use the smallest test that can catch the regression.
[Choose where the test belongs](../CODE_CONVENTIONS.md#tests) by what it covers, not how long it is.
Test HTTP contracts in [tests/http/](../tests/http/health.test.ts) through the full router, not by importing handlers.
Keep shared helpers like the [isolated test app](../tests/support/test-app.ts) in `tests/support/`.
Use `const { app, services } = await createTestAppAsync()` or [override storage](../tests/http/images.test.ts) with
`createTestAppAsync({ storage })`.
Auth uses the selected database and email delivery. By default, mail goes to an isolated local mailbox.
If you supply a database, close it yourself.
Use `bun test` for the fast feedback loop, including which data a fragment returns.
Use [Playwright](../tests/browser/) when the browser must decode a file, apply an HTMX swap or download a response.
[What worked in Happy DOM and what still needed Chromium](experiments/happy-dom.md).
When existing nodes must survive a swap, keep a handle to the original node. A locator alone can match a replacement.
Assert outcomes rather than incidental copy or classes.
Browser tests use OS-assigned app and mailbox ports. Set `BROWSER_TEST_PORT` only when a fixed port is necessary.

## Remove an example

Start with the feature folder and follow its imports. The examples are ordinary routes, not plugins.
If the feature owns a field in `Services`, remove it there, at startup and in the HTTP and browser fixtures.

- Remove the navigation and home links, then its page, API and fragment routes and registrations.
  Counter also owns `/api/count`. Keep `/api/health` when removing `/api/images/health`.
- Remove the browser initializer from [the entry](../src/frontend/scripts/index.ts), then the feature and its tests.
  Check fixtures and links in active docs. Keep the entry even when empty. The [home test](../tests/browser/home.browser.ts)
  checks the generated assets and local navigation without naming any examples.
- The [Prefetch example](research/navigation-prefetching.md) depends on Counter, Images and Account, never the reverse.
  When removing one, delete its matching page route, registration and tests under Prefetch too.
  Edit the ordered list in `PrefetchNavigation.tsx` once for both menus.
  Counter also owns the demo's count fragment and the hover instructions on Static.
  To retire all of Prefetch, remove `src/features/prefetch/`, `src/routes/prefetch/`,
  `src/routes/fragments/prefetch/`, both browser initializers, the main link, registrations and prefetch tests.
  The browser sign-in helper still serves the Account tests.
- To remove Real-time, delete its feature, page and API folders, links, registrations, browser initializer and tests.
  Follow `bun run inspect createChatService` to remove the shared room and its timer from startup and test fixtures.
- Keep [completed migrations](../migrations/README.md) independent of feature code. Retiring a page doesn't retire database history.
- Check table consumers with `bun run inspect counterTable` or `bun run inspect imagesTable`.
  The [database cookbook](../src/db/tests/drizzle.test.ts) owns its own table. Storage doesn't need the gallery.
  Keep `test:s3` with storage. Its [download check](../tests/browser/storage.browser.ts) doesn't need the gallery.
  Backups can use S3 even without uploads. Backup tests and local mail also use `emulates`.
- To remove sign-in, follow `bun run inspect createAuthService`.
  Remove its startup settings, router registration, account navigation,
  [account](../src/routes/account.tsx), [sign-in](../src/routes/sign-in.tsx) and [auth mount](../src/routes/api/auth/).
  Remove the sign-in, change-email and account initializers from [the browser entry](../src/frontend/scripts/index.ts).
  Remove the [feature](../src/features/auth/), config and Better Auth dependency.
  Remove account and auth config tests; unwind setup in [HTTP](../tests/support/test-app.ts) and
  [browser](../tests/browser/server.ts) fixtures. Without a test mailbox, print just `console.log("Ready:", server.url.origin)`.
  Keep Resend and the dev mailbox if another feature sends mail. Otherwise remove the mailbox, delivery settings and split
  commands. Both dev modes can call [runWatchersAsync(isNetworkMode)](../scripts/dev/watchers.ts) without email.
  Don't drop [account tables](../src/db/schema.ts) as part of removing the UI.
- Run `bun run check` and `bun run test:browser`. Browser tests bypass the production schema check.
  Point `DB_FILE_NAME` at a fresh temporary file for both `bun run db:push` and `bun run dev`.
  Removing a table can destroy data. If adapting an example, decide separately what to do with stored rows, files and public URLs.

## Decide what to share

Ask what else has to change when one feature goes away. Explicit route registrations are expected.
Rewriting a generic database example to remove a page is a sign that the example owns the wrong dependency.

Keep decisions together when changing only one side would break behavior.
For instance, [image keys](../src/features/images/image-key.ts) must agree on what uploads write and downloads can serve.
When changing what can be written, check what must still be readable. Test a record from before the change,
not just a round trip through the new writer. [Image HTTP tests](../tests/http/images.test.ts) seed old keys in a private
database and storage directory so unrelated browser scenarios can still start empty.

Storage accepts safe filenames without knowing the image formats. Local and S3 implementations share a contract because both run.
Services use Drizzle directly. Don't add a repository just to rename its methods.
Before adding a layer, name what a caller can stop doing or what mistake it can no longer make.
