# Transactional email

Transactional mail follows an account or service event, such as a sign-in request, reset or receipt.
For sign-in mail, time to a usable message matters more than a successful send request.

## What the status tells you

- Accepted by the sending provider: the provider took the request. It may still be queued, rejected or suppressed.
- Accepted by the recipient's mail server: the receiver took responsibility for delivery or relay.
  Under [SMTP](https://datatracker.ietf.org/doc/html/rfc5321#section-6.1), a success reply after message data marks that handoff.
  Providers often label it “delivered.” It does not prove inbox placement or a human read.
  Mail may land in spam or quarantine, or still be queued downstream.
  See [Postmark delivery events](https://postmarkapp.com/developer/webhooks/delivery-webhook).
- Delayed, bounced or complained: a delay may clear on retry; a hard bounce is a permanent failure for that send.
  A complaint is reported spam, not a delivery failure. Track these separately and respect suppressions for hard bounces
  and complaints instead of retrying blindly.
  See [SES event definitions](https://docs.aws.amazon.com/ses/latest/dg/monitor-sending-activity.html).

## What makes it dependable

- Authenticate the sending domain. SPF authorizes sending hosts for the envelope domain; DKIM signs on behalf of a domain.
  DMARC checks alignment between a passing SPF or DKIM domain and the visible From domain.
  It lets that domain publish a policy for messages that fail the check.
  Follow the receiver's requirements, such as [Gmail's sender guidelines](https://support.google.com/mail/answer/81126).
  Reputation, volume and complaints still affect filtering. Keep transactional traffic separate from marketing where practical.
- Compare providers on regional coverage, quotas, delivery diagnostics and how well they handle retries and suppressions.
  SMTP offers a standard sending interface; an API can give richer request errors and metadata.
  Neither inherently improves inbox placement. Correlate requests with provider message IDs and timestamps, not message bodies.
- Make retries safe and relevant. A request timeout can leave acceptance unknown; use deduplication where available.
  Authenticate webhooks and handle duplicate events.
  Don't retry expired challenges or issue a fresh secret on every transport retry.
  [Postmark's webhook docs](https://postmarkapp.com/developer/webhooks/webhooks-overview) show why delivery events can be retried.
- Check representative consumer and work inboxes; a sandbox or API success checks submission, not inbox delivery.
  Watch acceptance latency and bounce trends, and have a clear resend or alternate path if mail is late.
  See [email authentication](email-authentication.md) for what happens when a code or link reaches the user.
