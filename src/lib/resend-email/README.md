# Resend email

Copy `resend-email/` and [try-catch/](../try-catch/index.ts) side by side. Install the Resend SDK with `bun add resend@6.30.0`.

On the server, call `createEmailService(apiKey, from, baseUrl)` with a verified sender and `https://api.resend.com`.
Only use a trusted API URL. The SDK sends your key there.

`sendAsync({ to, subject, html, text })` returns an `Error` on failure or `null` on acceptance.
Acceptance doesn't guarantee delivery.

Run the [examples](index.test.ts) against a local mailbox with a fake key:

```bash
bun add -d emulates@1.9.1
bun test ./resend-email
```
