# Use emailed sign-in codes and database sessions

Use Better Auth email OTP and Resend for one passwordless signup and sign-in flow, with revocable SQLite sessions.
We accept [mailbox dependence](../research/authentication-options.md) for this disposable account example, not as MFA.
Mount [the official handler](https://better-auth.com/docs/integrations/elysia) under `/api/auth`.
Use Better Auth's browser client for account actions and its server API to decide which page to render.
This keeps the HTTP rate limiter and built-in session controls without maintaining a parallel account API.
We accept JavaScript on these two pages. See [the alternatives and failure tests](../experiments/email-sign-in.md).

[Local development](../authentication.md) replaces the Resend endpoint, not the code generator or session checks.
