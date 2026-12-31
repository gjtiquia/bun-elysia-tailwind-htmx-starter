import { expect, test } from "bun:test";
import { Database } from "bun:sqlite";
import { copyFileSync } from "node:fs";
import { join } from "node:path";
import { createDatabaseProject } from "../../../tests/support/database-project";

const notesSchema = `
    import { sqliteTable, int, text } from "drizzle-orm/sqlite-core";
    export const notes = sqliteTable("notes", {
        id: int().primaryKey(),
        body: text().notNull(),
    });
`;

// Kit asks about data loss even on dry runs against populated additions.
test("an older release can start and write without undoing an expansion", () => {
    const { cwd, start } = createDatabaseProject(notesSchema);
    const seed = join(cwd, "seed.sqlite");
    {
        using db = new Database(seed);
        db.run(`
            PRAGMA journal_mode = WAL;
            CREATE TABLE notes (
                id integer PRIMARY KEY,
                body text NOT NULL,
                title text,
                archived integer NOT NULL DEFAULT 0
            );
            CREATE INDEX titles ON notes(title);
            INSERT INTO notes VALUES (1, 'old', 'keep', 1);
            CREATE TABLE tags (name text);
            INSERT INTO tags VALUES ('keep');
            PRAGMA wal_checkpoint(TRUNCATE);
        `);
    }

    // Only this closed, checkpointed fixture: reproduce a WAL database without sidecars.
    const filename = join(cwd, "expanded.sqlite");
    copyFileSync(seed, filename);
    const result = start(filename);
    expect(result.exitCode, result.stderr).toBe(0);
    expect(result.stderr).toContain("Do not push");

    using db = new Database(filename, { readwrite: true });
    db.run("INSERT INTO notes (id, body) VALUES (2, 'new')");
    expect(
        db.query("SELECT title, archived FROM notes ORDER BY id").all(),
    ).toEqual([
        { title: "keep", archived: 1 },
        { title: null, archived: 0 },
    ]);
    expect(db.query("SELECT name FROM tags").values()).toEqual([["keep"]]);
});

const createNotesSql =
    "CREATE TABLE notes (id integer PRIMARY KEY, body text NOT NULL)";
test.each([
    ["missing column", "CREATE TABLE notes (id integer PRIMARY KEY)"],
    [
        "wrong type plus expansion",
        "CREATE TABLE notes (id integer PRIMARY KEY, body integer NOT NULL, extra text)",
    ],
    [
        "required column",
        `${createNotesSql}; ALTER TABLE notes ADD extra text NOT NULL`,
    ],
    [
        "null default",
        `${createNotesSql}; ALTER TABLE notes ADD extra text NOT NULL DEFAULT NULL`,
    ],
    [
        "unique index",
        `${createNotesSql}; CREATE UNIQUE INDEX unique_body ON notes(body)`,
    ],
    [
        "partial index",
        `${createNotesSql}; CREATE INDEX filtered ON notes(id) WHERE json_extract(body, '$.active')`,
    ],
    [
        "generated column",
        `${createNotesSql}; ALTER TABLE notes ADD extra text AS (json_extract(body, '$.value'))`,
    ],
    [
        "inline check",
        `${createNotesSql}; ALTER TABLE notes ADD extra text CHECK (body != '')`,
    ],
    [
        "child table",
        `${createNotesSql}; CREATE TABLE tags (noteId integer REFERENCES notes(id))`,
    ],
])("startup refuses incompatible or unrecognized drift: %s", (_, sql) => {
    const { cwd, start } = createDatabaseProject(notesSchema);
    const filename = join(cwd, "changed.sqlite");
    using db = new Database(filename);
    db.run(sql);
    const before = db.query("SELECT * FROM sqlite_schema").all();
    const result = start(filename);
    expect(result.exitCode, result.stderr).toBe(1);
    expect(result.stderr).toMatch(/out of sync|startup compatibility/);
    expect(db.query("SELECT * FROM sqlite_schema").all()).toEqual(before);
});
