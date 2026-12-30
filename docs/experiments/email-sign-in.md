# Can a local mailbox exercise the real sign-in flow?

Yes. Bun 1.4.4, Elysia 1.4.30, Better Auth 1.7.6, Drizzle 1.0.0-rc.4 with libSQL 0.18.0,
Resend 6.30.0 and emulates 1.9.1 worked together with no external accounts.
These observations apply to the pinned releases. See [options](../research/authentication-options.md).

## Where the library boundaries mattered

- The plugin registered a new address on successful verification. A returning user got the same ID and a different session.
  The sign-in endpoint consumes a code and issues a cookie. A code check alone isn't a login.
  We [mount Better Auth](../../src/routes/api/auth/_router.ts) because direct server calls
  skip [HTTP rate limits](https://better-auth.com/docs/concepts/rate-limit).
  We still require an exact Origin on POST, even for anonymous requests without a cookie.
- The plugin defaults to six digits, five minutes and three guesses. We chose encrypted OTP storage.
  Our unique verification identifier broke a second email-change request for the same destination.
  Switching to Better Auth's non-unique index let the adapter consume the newest challenge and remove older ones.
  With a disposable database from the earlier example, Drizzle recreated `auth_verification` and kept a seeded row.
  Concurrent redemption produced one session in a single process; this isn't evidence about distributed deployments.
  This is not [Pilcrow's browser-bound recipe](https://auth.pilcrowonpaper.com/email-code-authentication).
- Better Auth 1.7.6 sorts challenges by `createdAt`. In a fast local loop two sends sometimes shared a millisecond
  and the last emailed code failed. The ordered resend tests now advance the clock between sends, not between guesses.
  This doesn't resolve ties in production. Recheck with the installed adapter before relying on same-time ordering.
- The OTP plugin also registers password reset, including creation of a password credential.
  [The config](../../src/features/auth/service.ts) disables those routes and the built-in HTML error page.
  Other library endpoints are not limited to what appears in our UI. Check the installed version when adding plugins.
- Better Auth catches mail-hook exceptions. Setting the status on the hook's request context instead of throwing
  removed the need for a separate request-local delivery tracker. A rejected send now produces a visible 503 retry.
  Success doesn't prove delivery: requesting an email change to an occupied address succeeds without sending mail.
- Sign-out can expire a cookie even if the database deletion failed. With SQLite's `PRAGMA query_only = ON`,
  the original session still worked. We check it before passing the response to the browser.
  This trial also showed that provider error logs could include raw session tokens in SQL parameters.
  Disable those diagnostics and log application failures without credentials.
- Switching accounts in a second tab changed the cookie but left the first tab showing the old account.
  Its delete button could then delete the new account. The client sends the displayed session ID, not a token.
  [The mount](../../src/routes/api/auth/_router.ts) checks it against the cookie and returns 409 so a stale tab reloads.
  Changing email in another tab keeps the session ID. A stale form could ask for a code that was never sent.
  The client also sends the displayed user's update timestamp so the same check can catch that case.
  This is a consistency check, not an alternative way to authenticate.

Repeat with `bun test tests/http/account.test.ts` and `bun run test:browser`.
Playwright reads messages from the private emulator outbox, not an app route.
It exercises the [browser client](../../src/features/auth/scripts/auth-client.ts) with real cookies.

## Forms and redirects

- Native Post/Redirect/Get worked with JavaScript disabled. To keep email and codes out of URLs, the prototype used
  an opaque cookie and short-lived server state. Tabs shared a pending sign-in. Errors became a 303 followed by a 200.
- HTMX preserved failure statuses and needed no pending session, but we maintained fragment handlers,
  synthetic provider requests, cookie forwarding and custom redirects for an API the library already supplied.
- The [official client](https://better-auth.com/docs/plugins/email-otp) handles sign-in and account changes directly.
  Server-rendered pages still check the session. A separate auth entry saved public pages about 19 KB gzipped in Bun 1.4.4.
  We chose one [browser entry](../../src/frontend/scripts/index.ts) instead, so every feature registers in the same place.
  The [browser tests](../../tests/browser/account.browser.ts) check retry behavior, revocation from another browser,
  both inboxes, and cancellation and confirmation of deletion.

## Manual trials

- [Local setup](../authentication.md) started the built-in fleet dashboard. In Chromium, we read the HTML message,
  retried an incorrect code at 320px, opened the account on desktop and signed out of all devices.
  Ctrl+C released the app, dashboard and mail ports. Separate service and app commands also worked.
- The Resend client accepts an explicit base URL. A fake key and loopback address override ambient SDK defaults.
  Production startup was checked with missing and fixture credentials; we didn't send real email.
- The S3 fleet target rejected strict-authentication and bucket boot settings. Its default accepted an unsigned bucket
  creation. Keep the [strict S3 tests](s3-emulators.md) separate. The app uses real file-backed SQLite, not the in-memory
  emulator: we need real libSQL transactions, WAL and [snapshot behavior](sqlite-backups.md).
- Removing auth in a disposable copy left email, public examples and schema intact. Type checking and application tests passed.
  A separate protected JSON endpoint trial reused the page session helper and returned a greeting without the token.
