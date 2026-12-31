# Which SQLite driver supports awaited transactions?

We kept local SQLite files and chose Drizzle's libSQL driver so an exception after an awaited write still rolls back.
This was about transaction lifetime, not a need for a database server.

## The distinguishing check

On Bun 1.4.4 with Drizzle ORM 1.0.0-rc.4, insert a row in an async transaction callback, await the insert,
then throw. Catch the rejection outside the transaction and read the table. Seeing the exception alone proves nothing.

- With `drizzle-orm/bun-sqlite` and a disposable in-memory database, the row remained.
  The adapter passed the callback to a synchronous transaction wrapper that didn't await its promise.
  [Bun's SQLite transactions](https://bun.com/docs/runtime/sqlite#transactions) require synchronous callbacks.
- With `drizzle-orm/libsql`, `@libsql/client` 0.18.0 and a temporary file, the row was absent.
  A separate check updated an existing value, threw and recovered the previous value.
  We also reopened a file in a new process and read the committed count.

## Can a migration use the same connection code?

Yes. [The opener](../../src/db/connection.ts) doesn't import the current schema. A migration can use the same
driver with an existing file, preserve its journal mode and request exact 64-bit integers.

- `@libsql/client` 0.18.0 rejected a top-level `?mode=rw`. Encoding the SQLite file URI as the client's path
  let SQLite enforce [read/write without creation](https://sqlite.org/uri.html#recognized_query_parameters).
  Checking existence once wasn't enough: the pool can open another connection after the file moves.
- Resolve symlinks before converting the path to a URL. For `link/../scores.sqlite`, normalizing `..` first opened
  the wrong database.
  [Path tests](../../src/db/tests/connection-paths.test.ts) cover this, literal URL characters and a later pool open.
  Recheck URI handling when upgrading the driver.
- Drizzle's `tx.run()` created only the first of two tables in one SQL string. The libSQL transaction's
  `executeMultiple()` ran the full script and closing it without committing rolled the changes back.
  Neither the client nor the transaction supported `using`, so we close them in `finally`.

## What WAL changes

With WAL enabled, independent reads saw committed data while another transaction was writing.
Starting two write transactions together with `Promise.all` against the same file produced `SQLITE_BUSY`.
The other writer still committed. In a separate in-memory libSQL probe, the error was `TRANSACTION_ACTIVE`.

A run of 40 concurrent HTTP increments returned 40 successes and a final count of 40.
Concurrent requests don't guarantee overlapping transactions, so this doesn't contradict the direct test.

Run `bun test src/db` for the [file-backed examples](../../src/db/tests/drizzle.test.ts).
If a driver changes its async transaction support, repeat the rollback and competing-writer checks before switching.
A synchronous callback is still an option for an application that deliberately uses synchronous queries throughout.
