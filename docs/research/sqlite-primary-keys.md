# Should SQLite tables use integer IDs or UUIDs?

Start with `id: int().primaryKey()` when the starter's SQLite database can assign the ID at insert time.
That's the declaration on `counterTable` in [the schema](../../src/db/schema.ts).
Omit the ID on insert and SQLite fills it in, even without `autoIncrement: true`.

## Why integers fit SQLite

SQLite already uses an integer called the [rowid](https://www.sqlite.org/rowidtable.html) to find rows in ordinary tables.
Drizzle's `int().primaryKey()` produces `INTEGER PRIMARY KEY`, which gives that same key a name.

Consider fetching an image's filename by ID:

- With an integer primary key, SQLite looks up the row directly.
- With a UUID stored as a text primary key, SQLite first looks up the rowid in a separate unique index,
  then uses the rowid to fetch the filename. The table and the index both store the UUID.

SQLite's [worked example](https://www.sqlite.org/withoutrowid.html#benefits_of_without_rowid_tables) shows both lookups
and how a `WITHOUT ROWID` table changes the tradeoff.

## When does AUTOINCREMENT matter?

Suppose the gallery has images 1, 2 and 3. Delete image 3 and upload another.
A plain integer primary key can reuse 3, so an old link could now open a different image.

`imagesTable` uses `int().primaryKey({ autoIncrement: true })` instead.
SQLite tracks the highest committed ID inserted into the table so it won't automatically assign 3 again.
Use [AUTOINCREMENT](https://www.sqlite.org/autoinc.html) when preventing reuse is worth the extra writes.
It doesn't guarantee gapless numbering.

## When would a UUID help?

Choose a UUID if clients need to create records offline and merge them later without coordinating IDs.
Two offline devices could both assign image 3. Independently generated UUIDs make that collision unlikely.

A random UUID also makes neighboring URLs harder to guess. Still check access to each record, whatever its ID.
Keep the text IDs that Better Auth already uses for its own tables.
