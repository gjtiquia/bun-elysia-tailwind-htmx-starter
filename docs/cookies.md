# What does the starter store in cookies?

Better Auth manages the session cookie. The starter doesn't set application cookies.
See [configuration](../src/features/auth/service.ts) and [Better Auth defaults](https://better-auth.com/docs/concepts/cookies).

- Development: `better-auth-3000.session_token` at port 3000. The prefix uses the actual port.
- Production: `__Secure-better-auth.session_token` over HTTPS.
- The value is a signed session token. User information lives in SQLite, not in a cached browser session.
  Never copy token values into logs, screenshots or bug reports.
- The cookie is host-only, `HttpOnly`, `SameSite=Lax`, with path `/`. HTTPS adds `Secure`.
  The default lifetime is seven days. Active sessions can refresh after a day.
  [Page lookups](../src/features/auth/session.ts) pass refreshed or expired cookies back to the browser.
  Revoking a session invalidates it in SQLite even if another browser still has its old cookie.

Inspect the site's cookies in browser developer tools before sign-in, after verification and after sign-out.
An expiration header for a cookie the library clears is not evidence that the browser stored it.

`localhost`, `127.0.0.1`, Wi-Fi and Tailscale IPs have separate cookie stores. Ports on one host do not.
Distinct development names keep worktrees from overwriting each other's sessions, not from reading each other's cookies.
Use only trusted services on the same host.

When adding application-owned cookies, record their purpose, owner, contents and lifetime here.
Consider `src/features/cookies/` if the application needs shared cookie handling. Leave authentication cookies to Better Auth.
