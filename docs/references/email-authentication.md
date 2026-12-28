# Email authentication

Email sign-in shows that someone could obtain a message sent to an address.
A shared, forwarded or compromised mailbox weakens that claim.
Use separate challenges for sign-in, confirming an address and recovering an account; success in one should not authorize another.
[NIST SP 800-63B-4](https://pages.nist.gov/800-63-4/sp800-63b/authenticators/#out-of-band) prohibits email for out-of-band
authentication under its guidelines; it distinguishes email address confirmation and issued recovery codes from authentication.
An email sign-in code alone is not MFA.

## Code or magic link?

- A code lets people read mail on another device and return to the browser where sign-in started.
  It adds typing or pasting and can be phished. Binding the code to the initiating browser reduces accidental or unsolicited use,
  but means a different browser cannot complete that attempt.
- A magic link saves typing, but it might open in a different browser or device.
  If it works without the original browser, possession of the link is enough to redeem it.
  Mail scanners can follow links before the user. Prefer a landing page with an explicit confirmation before redemption,
  not a GET that signs the user in or consumes the link. Keep link tracking and third-party resources off credential-bearing URLs.
  See [Supabase's production checklist](https://supabase.com/docs/guides/platform/going-into-prod#email-link-validity).

## Challenge lifetime

Use unpredictable, purpose-bound secrets and consume them once, even if requests race.
Bind them to the intended address and account or pending flow, invalidate them if the address changes, and keep them out of logs.
Keep a verifier rather than the plaintext challenge. Short codes need guess limits and protection against offline guessing.
[Pilcrow's email code guide](https://auth.pilcrowonpaper.com/email-code-authentication) uses a browser-bound design and recommends
at least 40 bits of entropy (eight characters from a 32-symbol alphabet) and a slow hash. These are design choices, not a standard.

Choose a short expiry that still allows for normal mail delays.
Limit sends and verification attempts separately, avoid revealing whether an account exists, and avoid letting a new request
from another browser cancel a legitimate attempt.
Make resends and expired codes understandable without claiming a send reached the inbox.
See [OWASP's reset guidance](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html).
See [transactional email](transactional-email.md) for delivery and [authentication methods](authentication-methods.md) for recovery.
