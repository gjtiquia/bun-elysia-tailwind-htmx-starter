import { expect, onTestFinished, test } from "bun:test";
import { desc, eq } from "drizzle-orm";
import { int, sqliteTable } from "drizzle-orm/sqlite-core";
import { join } from "node:path";
import { createTestDirectory } from "../../../tests/support/test-directory";
import { tryCatchAsync } from "../../lib/try-catch";
import { openDatabaseAsync, type DatabaseService } from "../index";

// These examples should still run after removing every application table.
const scoresTable = sqliteTable("scores", {
    id: int().primaryKey(),
    points: int().notNull(),
});

test("prepare rows in parallel, then write them with one bulk insert", async () => {
    const db = await setupAsync();
    const files = [
        new File(["12"], "first.txt"),
        new File(["5"], "second.txt"),
    ];

    const rows = await Promise.all(
        files.map(async (file, index) => ({
            id: index + 1,
            points: Number(await file.text()),
        })),
    );

    await db.insert(scoresTable).values(rows);

    const saved = await db.select().from(scoresTable).orderBy(scoresTable.id);
    expect(saved).toEqual([
        { id: 1, points: 12 },
        { id: 2, points: 5 },
    ]);
});

test("a duplicate ID fails without changing the existing row", async () => {
    const db = await setupAsync();
    await db.insert(scoresTable).values({ id: 1, points: 5 });

    // Drizzle queries are awaitable. No .run() is needed inside tryCatchAsync either.
    const { error } = await tryCatchAsync(() =>
        db.insert(scoresTable).values({ id: 1, points: 10 }),
    );
    expect(error).toMatchObject({ cause: { code: "SQLITE_CONSTRAINT" } });

    const rows = await db.select().from(scoresTable);
    expect(rows).toEqual([{ id: 1, points: 5 }]);
});

test("use Promise.all for independent database reads", async () => {
    const db = await setupAsync();
    await db.insert(scoresTable).values([
        { id: 1, points: 5 },
        { id: 2, points: 12 },
    ]);

    const [total, leaders] = await Promise.all([
        db.$count(scoresTable),
        db
            .select()
            .from(scoresTable)
            .orderBy(desc(scoresTable.points))
            .limit(1),
    ]);

    expect(total).toBe(2);
    expect(leaders).toEqual([{ id: 2, points: 12 }]);
});

test("await related writes inside one transaction; other readers see only committed data", async () => {
    const db = await setupAsync();
    await db.insert(scoresTable).values({ id: 1, points: 10 });

    await db.transaction(async (tx) => {
        await tx
            .update(scoresTable)
            .set({ points: 7 })
            .where(eq(scoresTable.id, 1));
        await tx.insert(scoresTable).values({ id: 2, points: 3 });

        // Use db, not tx, to read from outside the open transaction.
        const [rows, total] = await Promise.all([
            db.select().from(scoresTable),
            db.$count(scoresTable),
        ]);
        expect(rows).toEqual([{ id: 1, points: 10 }]);
        expect(total).toBe(1);
    });

    const saved = await db.select().from(scoresTable).orderBy(scoresTable.id);
    expect(saved).toEqual([
        { id: 1, points: 7 },
        { id: 2, points: 3 },
    ]);
});

test("returning an error value from the callback still commits earlier writes", async () => {
    const db = await setupAsync();

    const result = await db.transaction(async (tx) => {
        await tx.insert(scoresTable).values({ id: 1, points: 10 });
        return { data: null, error: new Error("cancel changes") };
    });

    expect(result.error.message).toBe("cancel changes");
    expect(await db.select().from(scoresTable)).toEqual([
        { id: 1, points: 10 },
    ]);
});

test("throw inside the transaction for rollback, then handle the error outside", async () => {
    const db = await setupAsync();
    await db.insert(scoresTable).values({ id: 1, points: 10 });

    const { error } = await tryCatchAsync(() =>
        db.transaction(async (tx) => {
            await tx.delete(scoresTable).where(eq(scoresTable.id, 1));
            await tx.insert(scoresTable).values({ id: 2, points: 3 });
            throw new Error("cancel changes");
        }),
    );
    expect(error?.message).toBe("cancel changes");
    expect(await db.select().from(scoresTable)).toEqual([
        { id: 1, points: 10 },
    ]);
});

test("await independent write transactions one at a time", async () => {
    const db = await setupAsync();

    await insertScoreAsync(db, 1);
    await insertScoreAsync(db, 2);

    expect(await db.$count(scoresTable)).toBe(2);
});

test("overlapping the same writes with Promise.all rejects with SQLITE_BUSY even in WAL mode", async () => {
    const db = await setupAsync();
    await db.insert(scoresTable).values({ id: 1, points: 10 });

    const first = insertScoreAsync(db, 2);
    const second = insertScoreAsync(db, 3);
    await expect(Promise.all([first, second])).rejects.toMatchObject({
        code: "SQLITE_BUSY",
    });

    // Promise.all rejects early. It doesn't cancel the writer holding the lock.
    await first;
    const saved = await db.select().from(scoresTable).orderBy(scoresTable.id);
    expect(saved).toEqual([
        { id: 1, points: 10 },
        { id: 2, points: 0 },
    ]);
});

async function insertScoreAsync(db: DatabaseService, id: number) {
    await db.transaction(async (tx) => {
        await tx.insert(scoresTable).values({ id, points: 0 });
    });
}

async function setupAsync() {
    const filename = join(createTestDirectory(), "scores.sqlite");
    const { data: db, error } = await openDatabaseAsync(filename);
    if (error) throw error;
    onTestFinished(() => db.$client.close());

    await db.$client.execute(
        "CREATE TABLE scores (id INTEGER PRIMARY KEY, points INTEGER NOT NULL)",
    );
    return db;
}
