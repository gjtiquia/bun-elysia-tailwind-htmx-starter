# Can two working copies run together?

Yes. Try `bun run dev` in two checkouts with separate local databases and follow their printed URLs.
In a disposable trial on Bun 1.4.4 and Elysia 1.4.30, a third listener occupied the preferred port 34801.
The apps bound 34802 and 34803, dashboards 8790 and 8791, and the OS chose two different Resend ports.
We signed into different accounts using one cookie jar and checked both account APIs.
Closing the first listener and editing the second app kept its URL and login. Production refused the occupied port.

- Elysia's Bun adapter defaults to port reuse. [Startup](../../src/index.ts) disables it.
  [Retry the real bind](../../src/features/server/listen.ts) only for a development address conflict, not a failed permission check.
  Bun watch mode restarted with its original environment, losing changes to `process.env`.
  The [watcher launcher](../../scripts/dev/watchers.ts) creates a unique directory under `temp/dev/` for each run.
  It passes the path of the `port` file as `DEV_PORT_FILE` and removes only that run's directory on shutdown.
- Binding only IPv4 meant `localhost` could reach a different app using IPv6 on that port.
  [Development](../../src/features/server/dev-hosts.ts) binds both loopbacks when available.
  `bun run dev:network` replaces the app and dashboard IPv4 loopback bindings with `0.0.0.0`.
  Use `os.networkInterfaces()` to print actual IPv4 URLs, including Wi-Fi and Tailscale, without vendor-specific commands.
  Better Auth trusts those exact origins, not a wildcard.
  A conflict on a later socket closes the earlier ones before retrying. An IPv6-only blocker exercised that path.
  The selected port feeds every trusted development origin.
  In two live watchers we signed in on `localhost`, IPv4 and IPv6, then refreshed after a watch restart.
  HTTP tests cover Wi-Fi and Tailscale origins and reject unlisted addresses and wrong ports.
- In a disposable container with 3000 and 8790 occupied, network mode advertised the bridge IP on 3001 and 8791.
  We read a code from the dashboard, signed in and checked that the dashboard listed Resend administration.
  The Resend service itself stayed on loopback. Regular `dev` refused bridge connections to both the app and dashboard.
  Browser cookies don't distinguish ports; separate cookie names prevent one login overwriting another.
  That's convenience, not isolation from an untrusted localhost server.
- We used the actual emulator URL from the fleet manifest. For separate terminals, the printed command ties
  `dev:app` to an explicit running mailbox without a persistent file that could point to another checkout.
  We repeated sign-in with the split commands and checked that Ctrl+C released the listeners.
- [Playwright](../../playwright.config.ts) captures the app URL and optional mailbox URL from a complete readiness line.
  The browser server binds port zero before constructing auth so the OS chooses a free port without a separate probe.
