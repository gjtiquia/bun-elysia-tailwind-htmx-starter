# Which error details belong where?

Keep the full error on the server. Only development should show unexpected error details to the client.
Use Caddy for request history and [the application logger](../../src/lib/logger/index.ts) for operational messages.

## Why separate the two?

With Bun 1.4.4 and Elysia 1.4.30, we ran `174ce7f` against a disposable SQLite database.
After startup we renamed both demo tables in that copy and repeated requests over loopback.

- The count API, images page and download endpoint returned 500 with SQL in the body, even with `NODE_ENV=production`.
  Drizzle's query logging option doesn't control the exception text. Elysia's default response included that text.
- The upload handler returned a safe retry form but printed the original filename in both the error message and parameters.
  Pino 10.4.0 with `err.params` redaction hid the field in a synthetic example, not its contents in the message and stack.
- A custom JSON formatter kept only names, codes and stack locations. It put each failure in one journal record,
  but turned a missing table into a generic `SQLITE_ERROR` and lost useful context.
  We removed the formatter and the rule against logging errors. Native Bun output keeps messages, source excerpts and causes.
  This assumes private server logs. Don't deliberately log credentials or copy raw logs into public issues.

[The router](../../src/router.ts) now reports the error and leaves the detailed response to Elysia only in development.
In separate Bun processes, development returned the failed query. Production, staging and an unset environment
returned `Internal Server Error`. All four logged the SQL and parameter details, and retained the safe upload retry form.
A loopback S3 stub also let us distinguish an `AccessDenied` failure from a database failure without using a live provider.

## Why both lint and tests?

Four fresh agents worked in separate copies, two adding a JSON counter setter and two adding an image manifest.
All passed their own checks. A read-only write or closed database exposed SQL in both baseline extensions.
Both extensions with a centralized error hook returned safe failures without extra logging in the routes.
That hook doesn't intercept a handler deliberately returning an error message.
In a follow-up trial with the portable logger, a fresh agent handled an archive query outage with a safe 503,
logged the original database error once and tested both outcomes.

- [ESLint](../../eslint/errors/no-error-response.test.ts) caught four deliberately exposed errors in a route using
  `status`, `new Response`, `Response.json` and a direct handler return. It missed a message assigned to a string first.
  It allowed logging the same error on the server.
- [HTTP tests](../../tests/http/errors.test.ts) send the same request through the full router with different environments.
  Passing the setting also keeps static cache policy and error policy together without mutating shared environment variables.
  Reversing the development condition broke all four environment cases.
  Replacing the safe upload retry message with `error.message` failed both ESLint and the HTTP test for a leaked filename.
  Run `bun test tests/http` without a separate build or extra server.

## Reading the journal

We replayed Bun output through `systemd-cat` into standalone journald on Debian 12 with systemd 252.
A JSON line stayed together. Native errors split across records, and all four stderr error headings arrived at priority 6 (info).
A leading `<3>` changed the priority with level parsing enabled. We kept the portable text prefix instead.
`--grep='^level=ERROR'` found all four headings. Widen the time window without that filter for the actual diagnostics.
This tested the journal stream, not a deployed unit. See the [debugging workflow](../operations.md).

## Caddy filter

With the [simple site configuration](../operations.md#caddy-access-logs), Caddy 2.11.9 redacted Authorization but logged
our fake query token and signed Location header. A site-only access filter hid them on successful requests.
Stopping the upstream still put the query and a custom header in a separate proxy error.
Excluding that logger lost the reason for the 502.

When those fields shouldn't be retained, merge this into the **global** block at the top of a Caddyfile:

```caddyfile
{
    log default {
        format filter {
            request>uri regexp "\?.*$" ""
            request>headers delete
            resp_headers delete
        }
    }
}
```

With the site's plain `log` directive, this kept the connection refusal and removed the test values from both streams
on 2.8.4 and 2.11.9. The signed redirect still reached the client. It affects other sites using the default logger too.
Check [custom loggers](https://caddyserver.com/docs/caddyfile/directives/log) separately.
Test the merged configuration with fake values on a private host, including an offline upstream.

## What we left out

- A second access log. In an [after-response hook](https://elysiajs.com/essential/life-cycle#after-response),
  `set.status` was 200 for a missing image whose returned `Response.status` was 404.
  In a local health-route probe, both the baseline and the initial hook took about 0.39 microseconds per `app.handle` call
  (median of 15 warmed batches of 10,000 including body reads, excluding networking and failure logging).
- Request IDs. On Caddy 2.11.9, `header_up X-Request-Id {http.request.uuid}` overwrote a client ID and the forwarded
  UUID matched the access log. Revisit carrying it into the app if concurrent failures are difficult to distinguish.
