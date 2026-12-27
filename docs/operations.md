# Debug a failed request

Caddy records requests. The app reports failures. Both can write to the systemd journal.
Locally, use the browser's Network tab and the terminal running `bun run dev`.
The development server can return SQL and other diagnostics to the browser. Keep it private.

## Start with the time and URL

Suppose uploads stopped working this morning. Replace `myapp` with your service name.
If you lack access to the system journal, use `sudo journalctl` with the same arguments.

```bash
# check the process and recent restarts
systemctl status myapp

# find error headings since midnight
journalctl -u myapp --since today --grep='^level=ERROR'

# read the full error and stack around a matching timestamp
journalctl -u myapp --since "09:10" --until "09:15"

# watch both services while reproducing the problem
journalctl -u myapp -u caddy -f
```

- **No Caddy entry:** check that [access logging](#caddy-access-logs) is enabled for this site.
  Verify the hostname and whether the request reached this VPS.
- **502 or 504:** check the proxy error, service status and upstream port.
  Try `curl -i http://127.0.0.1:3000/api/health` on the VPS using the configured port.
  This checks the listener, not database or storage health.
- **500:** match the time and route to the operation. Look for the last `level=INFO 🦊 VERSION:` startup line before it.
  `SQLITE_READONLY` points to the database write. Check the service user's access to the database and its directory.
  For `ENOSPC`, check disk space with `df -h`. For S3 `AccessDenied`, check bucket permissions.
  Check for a separate cleanup failure before retrying. A failed request doesn't guarantee every change rolled back.
- **400 or 422:** inspect the response and submitted format. Ordinary input errors don't generate an application error log.

[logger](../src/lib/logger/index.ts) prefixes messages with `level=INFO`, `level=WARN` or `level=ERROR`.
These are searchable labels, not journal priorities. Stderr can arrive as info.
A severity filter misses the following stack and cause lines. For startup failures, also check the unfiltered journal.
Set `VERSION` to the deployed revision if shipping without Git. Otherwise startup falls back to a timestamp.

## Caddy access logs

Caddy's [official systemd service](https://caddyserver.com/docs/running) writes to the journal.
Add `log` to the site block to record requests from that point on:

```caddyfile
example.com {
    log
    reverse_proxy 127.0.0.1:3000
}
```

Validate the merged file with `sudo caddy validate --config /etc/caddy/Caddyfile`.
If it passes, run `sudo systemctl reload caddy` for the standard service and check a test request.

Treat both journals as private. Application errors can include SQL parameters and filenames.
Caddy can log query strings and signed redirect URLs. Redact before sharing.
To omit those fields, see the [optional Caddy filter](experiments/logging.md#caddy-filter).
