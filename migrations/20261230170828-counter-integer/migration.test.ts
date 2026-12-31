import { expect, onTestFinished, test } from "bun:test";
import { Database } from "bun:sqlite";
import { eq } from "drizzle-orm";
import { existsSync } from "node:fs";
import { join, relative } from "node:path";
import { pathToFileURL } from "node:url";
import { openDatabaseAsync } from "../../src/db/connection";
import { createTestDirectory } from "../../tests/support/test-directory";
import { imagesTable as originalImages } from "./00-schema";
import { imagesTable as migratedImages } from "./03-schema";

const expand = join(import.meta.dir, "01-expand.ts");
const backfill = join(import.meta.dir, "02-backfill.ts");
const contract = join(import.meta.dir, "03-contract.ts");

test("resume after a batch, preserve writes between batches, then contract", () => {
    using db = createHistoricalDatabase();
    db.run(`
        WITH RECURSIVE ids(n) AS (VALUES (1) UNION ALL SELECT n+1 FROM ids WHERE n < 501)
        INSERT INTO counter SELECT n, CAST(n AS TEXT) FROM ids;
    `);
    run(db.filename, expand);
    expectSchema(db, "01-schema.ts");
    run(db.filename, backfill);
    expect(
        db
            .query("SELECT count(*) FROM counter WHERE countInteger IS NULL")
            .values(),
    ).toEqual([[1]]);

    // A compatible writer still reads text and changes both columns together.
    db.run("UPDATE counter SET count = '20', countInteger = 20 WHERE id = 1");
    db.run("INSERT INTO counter VALUES (502, '0', 0)");
    run(db.filename, contract, "Missing or inconsistent");
    run(db.filename, backfill);
    run(db.filename, backfill);
    run(db.filename, contract);
    expectSchema(db, "03-schema.ts");
    run(db.filename, expand, "Unexpected counter schema");
    run(db.filename, contract, "Unexpected counter schema");

    expect(
        db.query("SELECT id, count FROM counter ORDER BY id").values(),
    ).toEqual(
        Array.from({ length: 502 }, (_, i) => {
            const id = i + 1;
            if (id === 1) return [1, 20];
            if (id === 502) return [502, 0];
            return [id, id];
        }),
    );
    expect(
        db
            .query(
                "SELECT name, type, [notnull], pk FROM pragma_table_info('counter')",
            )
            .values(),
    ).toEqual([
        ["id", "INTEGER", 0, 1],
        ["count", "INTEGER", 1, 0],
    ]);
    expect(
        db
            .query(
                "SELECT name FROM pragma_table_info('counter') WHERE dflt_value IS NOT NULL",
            )
            .all(),
    ).toEqual([]);
    expect(db.query("PRAGMA integrity_check").values()).toEqual([["ok"]]);
});

test("the Counter migration preserves image metadata and the next image ID", async () => {
    const filename = createHistoricalFile();
    const { data: db, error } = await openDatabaseAsync(filename, {
        create: false,
    });
    if (error) throw error;
    onTestFinished(() => db.$client.close());

    const image = {
        filename: "stored.png",
        originalFilename: "Family photo.png",
        createdAt: new Date("2025-01-02T12:34:56.789Z"),
        lastModifiedAt: new Date("2025-01-01T09:00:00Z"),
    };
    await db.insert(originalImages).values([
        { ...image, id: 7 },
        { ...image, id: 40, filename: "deleted.png" },
    ]);
    await db.delete(originalImages).where(eq(originalImages.id, 40));
    await db.run("INSERT INTO counter VALUES (1, '42')");

    run(filename, expand);
    run(filename, backfill);
    run(filename, contract);

    const images = await db.select().from(migratedImages);
    expect(images).toEqual([{ ...image, id: 7 }]);

    const [next] = await db
        .insert(migratedImages)
        .values({ ...image, filename: "next.png" })
        .returning({ id: migratedImages.id });
    expect(next.id).toBe(41);
});

test("distinct 64-bit IDs survive the backfill without rounding", () => {
    using db = createHistoricalDatabase();
    db.run(`
        INSERT INTO counter VALUES
            (9007199254740992, '1'),
            (9007199254740993, '2'),
            (9223372036854775807, '9007199254740991')
    `);
    run(db.filename, expand);
    run(db.filename, backfill);
    run(db.filename, contract);

    const rows = db
        .query("SELECT CAST(id AS TEXT), count FROM counter ORDER BY id")
        .values();
    expect(rows).toEqual([
        ["9007199254740992", 1],
        ["9007199254740993", 2],
        ["9223372036854775807", Number.MAX_SAFE_INTEGER],
    ]);
});

test("an invalid count rolls back its batch; a stale backfill blocks contraction", () => {
    using db = createHistoricalDatabase();
    db.run("INSERT INTO counter VALUES (1, '42'), (2, 'not-a-number')");
    run(db.filename, expand);
    const invalid = ["not-a-number", "01", "-1", "9007199254740992", "42\0x"];
    for (const count of invalid) {
        db.run("UPDATE counter SET count = ? WHERE id = 2", [count]);
        run(db.filename, backfill, "Invalid text count at id 2");
        expect(db.query("SELECT * FROM counter ORDER BY id").all()).toEqual([
            { id: 1, count: "42", countInteger: null },
            { id: 2, count, countInteger: null },
        ]);
    }
    db.run("UPDATE counter SET count = '7' WHERE id = 2");
    run(db.filename, backfill);
    db.run("UPDATE counter SET count = '43' WHERE id = 1");
    run(db.filename, contract, "Missing or inconsistent");
    expect(db.query("SELECT * FROM counter WHERE id = 1").get()).toEqual({
        id: 1,
        count: "43",
        countInteger: 42,
    });

    db.run("UPDATE counter SET countInteger = NULL WHERE id = 1");
    run(db.filename, backfill);
    run(db.filename, contract);
    expect(db.query("SELECT count FROM counter ORDER BY id").values()).toEqual([
        [43],
        [7],
    ]);
});

test("equivalent SQLite formatting does not prevent a migration", () => {
    using db = new Database(join(createTestDirectory(), "old.sqlite"));
    db.run(
        "CREATE TABLE counter (id INTEGER PRIMARY KEY, count TEXT NOT NULL)",
    );
    db.run("INSERT INTO counter VALUES (1, '42')");
    run(db.filename, expand);
    run(db.filename, backfill);
    run(db.filename, contract);
    expect(db.query("SELECT * FROM counter").values()).toEqual([[1, 42]]);
});

test("backfill refuses a conflict rule that could silently delete a row", () => {
    using db = new Database(join(createTestDirectory(), "changed.sqlite"));
    db.run(`
        CREATE TABLE counter (
            id integer PRIMARY KEY,
            count text NOT NULL,
            countInteger integer UNIQUE ON CONFLICT REPLACE
        );
        INSERT INTO counter VALUES (1, '7', NULL), (2, '7', NULL);
    `);
    const before = db.query("SELECT * FROM counter ORDER BY id").all();
    run(db.filename, backfill, "Unexpected counter schema");
    expect(db.query("SELECT * FROM counter ORDER BY id").all()).toEqual(before);
});

test.each(["counter", "COUNTER_NEXT"])(
    "refuse dependencies on %s before rebuilding",
    (parent) => {
        using db = createHistoricalDatabase();
        db.run("INSERT INTO counter VALUES (1, '7')");
        run(db.filename, expand);
        run(db.filename, backfill);
        db.run(
            `PRAGMA foreign_keys = OFF; CREATE TABLE child (parent INTEGER REFERENCES ${parent}(id) ON DELETE CASCADE); INSERT INTO child VALUES (1)`,
        );
        run(db.filename, contract, "Review counter dependencies");
        expect(db.query("SELECT parent FROM child").values()).toEqual([[1]]);
    },
);

test("a blocked commit leaves the expanded table ready for another attempt", () => {
    using db = createHistoricalDatabase();
    db.run("INSERT INTO counter VALUES (1, '42')");
    run(db.filename, expand);
    run(db.filename, backfill);

    // In rollback journal mode a reader lets the swap begin but prevents commit.
    db.run("PRAGMA journal_mode = DELETE");
    db.run("BEGIN");
    db.query("SELECT * FROM counter").get();
    run(db.filename, contract, "database is locked");
    db.run("COMMIT");

    expect(db.query("SELECT * FROM counter").values()).toEqual([[1, "42", 42]]);
    run(db.filename, contract);
    expect(db.query("SELECT * FROM counter").values()).toEqual([[1, 42]]);
});

test("never create a database at a mistyped path", () => {
    const filename = join(createTestDirectory(), "missing.sqlite");
    const result = Bun.spawnSync([process.execPath, expand, filename]);
    expect(result.exitCode).toBe(1);
    expect(existsSync(filename)).toBe(false);
});

function createHistoricalFile() {
    const filename = join(createTestDirectory(), "old.sqlite");
    runKit("db:push", filename, "00-schema.ts");
    return filename;
}

// Inspect the file independently of libSQL, including text after an embedded NUL.
function createHistoricalDatabase() {
    const filename = createHistoricalFile();
    const db = new Database(filename, { readwrite: true, create: false });
    db.run("PRAGMA journal_mode = WAL");
    return db;
}

function expectSchema(db: Database, schema: string) {
    const plan = runKit("db:validate", db.filename, schema);
    expect(plan).toMatchObject({ dialect: "sqlite", status: "no_changes" });
}

// Compare the complete historical snapshots, independent of today's application schema.
function runKit(
    command: "db:push" | "db:validate",
    filename: string,
    schema: string,
) {
    const result = Bun.spawnSync(
        [
            process.execPath,
            "--no-env-file",
            "run",
            command,
            "--dialect",
            "sqlite",
            "--schema",
            relative(process.cwd(), join(import.meta.dir, schema)),
            "--url",
            pathToFileURL(filename).href,
            "--output",
            "json",
        ],
        { env: { PATH: process.env.PATH }, stdin: "ignore" },
    );
    expect(result.exitCode, result.stderr.toString()).toBe(0);
    return JSON.parse(result.stdout.toString());
}

function run(filename: string, script: string, expectedError?: string) {
    const result = Bun.spawnSync([process.execPath, script, filename]);
    const stderr = result.stderr.toString();
    expect(result.exitCode, stderr).toBe(expectedError ? 1 : 0);
    if (expectedError) expect(stderr).toContain(expectedError);
}
