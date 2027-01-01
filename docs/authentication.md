# Sign in and send email

## Try it locally

After [setup](../README.md#setup), follow the app URL printed at startup and open Account.
Enter `alice@example.test` and follow the Mailbox URL in the same terminal. Choose the recipient or open the newest message.
The first successful sign-in creates the account. Use another browser profile to test signing out of all devices.

The [browser client](../src/features/auth/scripts/auth-client.ts) needs JavaScript for sign-in and account actions.
A reload starts over at the email prompt. Use the newest code. [Why this integration?](experiments/email-sign-in.md)

- Open `http://localhost:3000` or the printed fallback. IPv4 loopback also works.
  Different hostnames have [separate cookies](cookies.md); sign in separately on each.
- For another device, run `bun run dev:network`. Choose the app and Mailbox URLs with the same reachable IP,
  e.g. your computer's Wi-Fi address on the same LAN or its Tailscale address on the tailnet.
  Open the mailbox in another tab to read the code. Restart after changing networks so the printed URLs and origins match.
- Network mode binds both the app and the full dashboard to **all IPv4 interfaces**, not just Wi-Fi or Tailscale.
  Anyone who can reach the dashboard can read every code and change emulator state. Development errors can include
  private details, uploads are public and email rate limits are off. Use trusted networks and disposable data only.
  The underlying Resend and fleet APIs stay on loopback. Stop with Ctrl+C when finished.

## Local services

`bun run dev` starts the [emulator and dashboard](../scripts/dev/mailbox.ts) before the watchers.
The app starts at `PORT` (default 3000) and retries the next port if occupied.
The watcher [remembers the selected port](experiments/development-ports.md) across edits until you stop the command.
The dashboard prefers 8790. The OS assigns the Resend API port. Different app ports use distinct development cookie names.
Cookies are still sent across ports on the same host, so use only trusted services on localhost.

To keep messages across app restarts, run `bun run dev:services` and paste its printed `dev:app` command
in a second terminal in the same checkout. It supplies the loopback `RESEND_EMULATOR_URL` for that specific run.
Copy the new command after restarting services; don't save the temporary address in `.env`.
Stop with Ctrl+C. Mail is in memory; the accounts live in SQLite.
The first development launch generates a private signing secret in `data/.auth-secret`. Keep it local.

- Mailbox empty? Check the selected recipient and the URLs in your terminal.
  A stopped emulator doesn't cause a fallback to real mail. S3 is separate: see [storage tests](README.md#test-storage).
- Treat this like a local database admin tool. Anyone who can read the inbox can sign in as any address,
  including accounts in a [restored snapshot](backups.md#inspect-a-production-snapshot-locally). Use only `bun run dev` for those.
- [HTTP tests](../tests/http/account.test.ts) and [Playwright](../tests/browser/account.browser.ts) use
  their own disposable database and emulator, not the dev fleet or real credentials.

## Send real email

Set `RESEND_API_KEY` and `RESEND_FROM` for a [verified sending domain](https://resend.com/docs/send-with-nodejs).
To deliberately send real email locally, use `EMAIL_DELIVERY=resend bun run dev`.
The startup warning confirms you're using the real API. Use your own test recipient, not a production database copy.
Keep logs private: the SDK prints failed provider responses outside production.

[Email configuration](../email.config.ts) selects the API and sender.
The [email service](../src/lib/resend-email/README.md) accepts a recipient, subject, text and HTML.
It returns an error or null; acceptance is not [proof of delivery](references/transactional-email.md).
The [code email](../src/features/auth/code-email.ts) belongs to auth, not to the sender.

## Production

`bun run start` requires real delivery settings and [auth settings](../auth.config.ts). See [.env.example](../.env.example).

- Production binds the configured port or fails; it never silently moves away from the reverse proxy.
- Set `BETTER_AUTH_URL` to the public HTTPS origin, e.g. `https://app.example.com`, not the internal listening address.
  Keep the app bound to loopback behind [Caddy](operations.md). The proxy must supply a trustworthy
  `X-Forwarded-For` and preserve the browser's Origin. Don't pass untrusted forwarded headers through.
- Generate `BETTER_AUTH_SECRET` once with `openssl rand -base64 32`. Store it privately across restarts,
  separately from the database. Don't reuse development secrets. Leave `EMAIL_DELIVERY` unset or set it to `resend`.
- Production uses Better Auth's [rate limiter](https://better-auth.com/docs/concepts/rate-limit) on the HTTP handler.
  The counters are per process, IP and path, not a global email budget. Without a client IP the limit is shared.
  Review abuse controls, real delivery, sender reputation and provider quotas before opening public signup.

## Account behavior

The [account page](../src/routes/account.tsx) redirects anonymous visitors to `/sign-in`.
Signed-in visitors opening `/sign-in` go to `/account`.
Better Auth owns `/api/auth/*`. Its `GET /api/auth/get-session` returns session and user data or JSON `null`.
Treat responses as sensitive, including tokens returned to the official client. Don't log them.

- Expand a session to see its browser details.
  Use separate browser profiles to try individual, other-session and all-session sign-out.
  Session listing and deletion require a recent sign-in. If prompted, sign out and sign in again.
- To change email, enter your new address and verify codes from your current inbox, then your new one.
  An address already in use won't receive a code. Start over if you chose the wrong address.
  The user ID stays the same and other sessions stay active.
- Deletion asks for confirmation and removes the account and its sessions. Signing up again creates a new identity.
  Browser confirmation is a UI guard, not server authorization. Better Auth checks session freshness.
  Before adding user-owned data, decide how deletion affects rows, files and [backups](backups.md).
  Consider Better Auth's [deletion hooks and verification](https://better-auth.com/docs/concepts/users-accounts).

Only the account example requires a session.
Use the stable ID for authorization, not a submitted email or ID. Signing in doesn't protect other routes.
Counter, uploads, gallery and downloads remain public. See [removing examples](architecture.md#remove-an-example).
