# Authentication methods

Choose for the damage an account takeover could cause, the devices people have, and how they regain access if they lose one.
Compare the whole account, not just its strongest sign-in option.
[Authentication methods by Pilcrow](https://auth.pilcrowonpaper.com/authentication-methods) surveys the common choices.

## What each method proves

- Password: something the user knows. Familiar and works across devices, but reuse and phishing make it risky on its own.
  Favor length, block common or compromised passwords, allow password managers, and avoid routine forced changes.
  Store salted password hashes with a suitable password hashing function, such as Argon2id.
  See [NIST password guidance](https://pages.nist.gov/800-63-4/sp800-63b/authenticators/#passwordver) and
  [OWASP password storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html).
- One-time password (OTP) describes a code used once, not a factor count. An emailed OTP is issued by the service.
  [Time-based OTP (TOTP)](https://www.rfc-editor.org/rfc/rfc6238) uses a shared seed and the current time, without waiting for mail.
  TOTP-only sign-in with an ordinary code generator proves possession of the seed, not a separate knowledge factor.
  It requires enrolling an authenticator and planning for device loss. A copied seed can generate future codes until replaced.
- Multi-factor authentication (MFA) requires distinct factor types: something you know, have, or are.
  A password plus TOTP is MFA; two passwords are not. A purpose-built OTP authenticator can itself require a PIN or biometric
  as a separate activation factor, but don't assume that from a generic app lock. Manually entered OTPs remain phishable.
  See [NIST's OTP authenticator types](https://pages.nist.gov/800-63-4/sp800-63b/authenticators/#singlefactorOTP).
- Passkey: a site-bound public-key credential. The site stores the public key; a local PIN or biometric can verify the user
  without sharing it with the site. Passkeys resist phishing; requiring and checking user verification can provide MFA.
  Synced passkeys ease device replacement but rely on the sync provider; a device-bound key needs a spare or a recovery path.
  See [FIDO Alliance passkeys](https://fidoalliance.org/passkeys/).
- Email code or magic link: proves access to the message, not legal identity or necessarily exclusive control of the mailbox.
  Familiar and passwordless, but depends on timely mail. See [email authentication](email-authentication.md).

## Federated sign-in

OAuth 2.0 delegates access to resources. OpenID Connect (OIDC) adds authentication via an ID token.
Use a maintained OIDC library with authorization code flow and PKCE, which binds code redemption to the initiating client.
Validate the ID token and identify the account by issuer and subject together, not email alone.
Don't silently link accounts just because email addresses match.
Federation reduces local credential handling but depends on the provider's availability and account policies.
The app still owns its [session](sessions.md) and access decisions.
See [OIDC Core](https://openid.net/specs/openid-connect-core-1_0.html#ClaimStability) and
[OAuth security best practice](https://www.rfc-editor.org/rfc/rfc9700.html#section-2.1).

## Plan for loss and recovery

A spare enrolled authenticator or offline, single-use recovery codes can avoid dependence on the same lost device.
Recovery codes are credentials: keep them separate from the authenticator, throttle verification and invalidate them on use.
Protect factor replacement and account linking as carefully as sign-in, and notify the user of recovery or factor changes.
If mailbox access alone can bypass MFA or passkeys through recovery, it determines how hard the account is to take over.
See [NIST account recovery](https://pages.nist.gov/800-63-4/sp800-63b/events/#recovery).
