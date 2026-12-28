# How much authentication should the starter include?

Aim for one self-service path that works in a fresh clone without a provider account.
Keep the public examples independent and make a real account page and API demonstrate the session boundary.

## What would we need to maintain?

- **Email code:** first and returning visits use the same form. No password storage, reset or separate signup flow.
  Mail outages block new sign-ins; mailbox compromise grants access. A magic link shares that dependency and can
  open in the wrong browser. A number is easy to move between a phone and a laptop.
- **Password:** returning users could sign in during a mail outage, but address verification and recovery still need a plan.
  We'd also own password selection, storage, changes and resets.
- **Authenticator app alone:** still a single factor with ordinary TOTP. Who enrolls the authenticator? What happens
  after losing the phone? Setup, replacement and independent recovery are more work, not less.
- **Passkeys:** a good reason to revisit this choice if phishing resistance matters. An email fallback can undermine that
  benefit. [Pilcrow](https://auth.pilcrowonpaper.com/authentication-methods) recommends email and passkeys for new apps,
  including an option to require passkeys. Email codes alone aren't that design.

See [authentication methods](../references/authentication-methods.md) and [email codes](../references/email-authentication.md).
An account with access to sensitive data or money warrants a separate risk and recovery decision.

## Which integration?

[Better Auth's email OTP plugin](https://better-auth.com/docs/plugins/email-otp) can create a user on successful
verification. [Database sessions](https://better-auth.com/docs/concepts/session-management) fit the existing SQLite
deployment and let the server revoke access. The [Elysia example](https://better-auth.com/docs/integrations/elysia)
mounts a handler. Can the official browser client manage sessions and email changes while pages stay server-rendered?
Verify with the actual asynchronous Drizzle driver, not a synchronous SQLite substitute.

For local delivery, a fixed code skips the behavior we most need to exercise. A fake sender can test template data but
miss the SDK request. An SMTP catcher requires changing transports from the production HTTP API.
[Emulating Resend](https://emulates.dev/services/resend) instead lets the real SDK send the actual code to a
[visual mailbox](https://emulates.dev/docs/notifications). This still can't check sender DNS or deliverability.

[What we tried](../experiments/email-sign-in.md) · [Decision](../adr/0002-email-sign-in.md)
