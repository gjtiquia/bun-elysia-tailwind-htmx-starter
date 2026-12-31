# Database migrations

Most changes only need `bun run db:push`. Preview changes with `bun run db:validate` first.

Write a migration when existing data needs to change or a push might delete it.

## Create a migration

Run this **before** editing [schema.ts](../src/db/schema.ts):

```bash
bun run db:migration:scaffold counter-integer
```

The new timestamped folder contains:

- `00-schema.ts` - a copy of your schema file. Check it against the database you're upgrading.
- `README.md` - instructions for you to fill in.

## Write the steps

Use the [Counter migration](20261230170828-counter-integer/README.md) as an example.

- Number scripts in the order they run. One script is fine.
- [Open the database](open-database.ts) and use Drizzle as you would in the app.
- Keep SQL in `.sql` files. Use [`executeMultiple()`](20261230170828-counter-integer/03-contract.ts) for multiple statements.
- Save `NN-schema.ts` after each schema change. Import these snapshots, not the app's current schema.
- Test the migration in `migration.test.ts` with `bun run test:tools`.

## Run a migration

Nothing runs automatically. On a fresh install, skip these folders.

Follow the migration's README on a [restored copy](../docs/backups.md#inspect-a-production-snapshot-locally) first.
Use the [release checklist](../docs/database-releases.md) before changing a live database.
