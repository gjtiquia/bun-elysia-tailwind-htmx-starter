# SSH port forwarding

Use [SSH local forwarding](https://man.openbsd.org/ssh#L) when you need to reach a service on an authorized remote host
without exposing its port publicly. Bind the local listener to loopback so other machines cannot connect to it.

Suppose a database service listens on `127.0.0.1:5432` on `server.example`:

```bash
ssh -N -L 127.0.0.1:15432:127.0.0.1:5432 user@server.example
```

While SSH is running, point your local database client at `127.0.0.1:15432`.
The first address and port are on your machine; the second are seen from the SSH server.
The database still requires its own authentication.

A tunnel connects to the live service. It does not make a writable tool read-only.
Use a read-only database account for live inspection.
For edits or experiments, restore a [backup](database-backups.md) into an isolated local copy.
Protect the copy as you would the original if it contains sensitive data.
