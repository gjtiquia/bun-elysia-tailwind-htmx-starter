# Bun Elysia Tailwind HTMX Starter

## setup

Use Bun 1.4.4+ and Node 22.13+ (Drizzle CLI and Playwright).

```bash
# install dependencies
bun install

# setup .env
cp .env.example .env

# setup db
bun run db:push

# start the app and local mailbox
bun run dev
```

Open the app URL printed at startup and choose Account. Use any test address.
Read the code at the printed Mailbox URL.
Use trusted networks only: uploads are public and anyone with mailbox access can sign in.

## commands

```bash
# production server at port 3000 by default (requires auth and email settings in .env.example)
bun run start

# start server at port 5000 (on a VPS, point Caddy at 127.0.0.1:5000)
PORT=5000 bun run start

# dev server with local email (starts at PORT or 3000, tries the next port if busy)
bun run dev

# expose the app, mailbox and emulator controls on all IPv4 interfaces (Wi-Fi, Tailscale, etc.)
bun run dev:network

# or run the mailbox separately, then paste the printed dev:app command in another terminal
bun run dev:services

# typecheck and generate build artifacts
bun run build

# run fast application tests
bun test

# run ESLint rule and script tests
bun run test:tools

# check before review (lint, tests, build, tooling fixtures)
bun run check

# run browser tests (install Chromium once)
bunx playwright install chromium
bun run test:browser

# run the same browser tests against local S3 (no credentials needed)
bun run test:s3

# preview schema changes
bun run db:validate

# apply reviewed changes to the configured database
bun run db:push

# capture the starting schema for a manual migration, before editing schema.ts
bun run db:migration:scaffold <name>

# start Drizzle Studio
bun run db:studio

# back up SQLite and list the latest 10 snapshots
bun run db:backup
bun run db:backup:list

# inspect a backup without replacing the current database
bun run db:restore <filename> --output data/copy.sqlite
DB_FILE_NAME=data/copy.sqlite bun run db:studio
```

## debugging

Run `bun run dev` and watch the terminal. On a VPS with systemd, replace `myapp` with your service name.

```bash
# check recent application logs
journalctl -u myapp --since "1 hour ago"

# watch the app and Caddy while reproducing a problem
journalctl -u myapp -u caddy -f
```

[Enable Caddy access logs and diagnose a failed request](docs/operations.md)

## project docs

- [project tech stack](./TECH_STACK.md)
- [project code conventions](./CODE_CONVENTIONS.md)
- [extend or remove the examples](./docs/architecture.md)
- [sign in and configure real email](./docs/authentication.md)
- [switch to S3](./docs/README.md#storage)
- [change a populated database](./migrations/README.md)
- [back up and restore a database](./docs/backups.md)
- [engineering references](./docs/references/README.md)

