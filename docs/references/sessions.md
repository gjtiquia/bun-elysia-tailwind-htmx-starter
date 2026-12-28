# Sessions

Authentication establishes who signed in. A session lets subsequent requests act as that user without repeating the sign-in.
For a typical browser app, an opaque, random ID in a cookie backed by a server-side record makes individual sessions easy to revoke.
The tradeoff is that requests depend on the session store.
A self-contained signed token reduces lookups, but without revocation state a stolen copy generally works until it expires.
Short expiration limits that window; it doesn't provide instant logout.

## Lifetime and revocation

- Treat the cookie as a bearer credential. Use HTTPS, a host-only cookie with `Secure` and `HttpOnly`, and an explicit
  `SameSite` policy that fits the sign-in flow. Use CSRF protection on state-changing requests, not just cookie flags.
- Issue a new session ID on sign-in and privilege changes. Enforce idle and overall limits on the server.
  Check authorization on each request and require recent authentication for sensitive actions such as changing recovery details.
- On logout, revoke the server-side session and clear the cookie. Clearing only the cookie leaves a copied token usable.
  Distinguish signing out this session from revoking all sessions after suspected compromise or account recovery.
  Review linked-provider sessions and refresh tokens separately; ending the app session does not necessarily end those.
  If cached session state is used, its invalidation delay is part of the revocation guarantee.

See [OWASP session management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) and
[NIST session management](https://pages.nist.gov/800-63-4/sp800-63b/session/).

## Backups and restores

Restoring an old snapshot can bring back a session revoked after the snapshot or a challenge that was previously consumed.
Prefer leaving temporary sessions and challenges out of restores, or invalidating them before reopening the restored service.
If signed sessions survive independently of the database, plan how to invalidate those too.
Keep durable accounts and credential enrollments recoverable; review password, factor and account changes lost after the snapshot.
Protect backups as credential material, especially if they contain TOTP seeds or reusable session tokens.
Test that a restored account can sign in again but a previously revoked session cannot.
See [database backups](database-backups.md) for snapshot protection and restore testing.
