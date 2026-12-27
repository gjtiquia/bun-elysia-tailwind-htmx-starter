import { expect, onTestFinished, test } from "bun:test";
import { desc, eq } from "drizzle-orm";
import { createTestDatabaseAsync } from "../../tests/support/test-database";
import { createTestDirectory } from "../../tests/support/test-directory";
import { tryCatchAsync } from "../lib/try-catch";
import type { Database } from "./index";
import { counterTable } from "./schema";

test("prepare rows in parallel, then write them with one bulk insert", async () => {
    const db = await setupAsync();
    const files = [
        new File(["12"], "first.txt"),
        new File(["5"], "second.txt"),
    ];

    const rows = await Promise.all(
        files.map(async (file, index) => ({
            id: index + 1,
            count: Number(await file.text()),
        })),
    );

    await db.insert(counterTable).values(rows);

    const saved = await db.select().from(counterTable).orderBy(counterTable.id);
    expect(saved).toEqual([
        { id: 1, count: 12 },
        { id: 2, count: 5 },
    ]);
});

test("a duplicate ID fails without changing the existing row", async () => {
    const db = await setupAsync();
    await db.insert(counterTable).values({ id: 1, count: 5 });

    // Drizzle queries are awaitable. No .run() is needed inside tryCatchAsync either.
    const { error } = await tryCatchAsync(() =>
        db.insert(counterTable).values({ id: 1, count: 10 }),
    );
    expect(error).toMatchObject({ cause: { code: "SQLITE_CONSTRAINT" } });

    const rows = await db.select().from(counterTable);
    expect(rows).toEqual([{ id: 1, count: 5 }]);
});

test("use Promise.all for independent database reads", async () => {
    const db = await setupAsync();
    await db.insert(counterTable).values([
        { id: 1, count: 5 },
        { id: 2, count: 12 },
    ]);

    const [total, leaders] = await Promise.all([
        db.$count(counterTable),
        db
            .select()
            .from(counterTable)
            .orderBy(desc(counterTable.count))
            .limit(1),
    ]);

    expect(total).toBe(2);
    expect(leaders).toEqual([{ id: 2, count: 12 }]);
});

test("await related writes inside one transaction; other readers see only committed data", async () => {
    const db = await setupAsync();
    await db.insert(counterTable).values({ id: 1, count: 10 });

    await db.transaction(async (tx) => {
        await tx
            .update(counterTable)
            .set({ count: 7 })
            .where(eq(counterTable.id, 1));
        await tx.insert(counterTable).values({ id: 2, count: 3 });

        // Use db, not tx, to read from outside the open transaction.
        const [rows, total] = await Promise.all([
            db.select().from(counterTable),
            db.$count(counterTable),
        ]);
        expect(rows).toEqual([{ id: 1, count: 10 }]);
        expect(total).toBe(1);
    });

    expect(
        await db.select().from(counterTable).orderBy(counterTable.id),
    ).toEqual([
        { id: 1, count: 7 },
        { id: 2, count: 3 },
    ]);
});

test("returning an error value from the callback still commits earlier writes", async () => {
    const db = await setupAsync();

    const result = await db.transaction(async (tx) => {
        await tx.insert(counterTable).values({ id: 1, count: 10 });
        return { data: null, error: new Error("cancel changes") };
    });

    expect(result.error.message).toBe("cancel changes");
    expect(await db.select().from(counterTable)).toEqual([
        { id: 1, count: 10 },
    ]);
});

test("throw inside the transaction for rollback, then handle the error outside", async () => {
    const db = await setupAsync();
    await db.insert(counterTable).values({ id: 1, count: 10 });

    const { error } = await tryCatchAsync(() =>
        db.transaction(async (tx) => {
            await tx.delete(counterTable).where(eq(counterTable.id, 1));
            await tx.insert(counterTable).values({ id: 2, count: 3 });
            throw new Error("cancel changes");
        }),
    );
    expect(error?.message).toBe("cancel changes");
    expect(await db.select().from(counterTable)).toEqual([
        { id: 1, count: 10 },
    ]);
});

test("await independent write transactions one at a time", async () => {
    const db = await setupAsync();

    await insertCounterAsync(db, 1);
    await insertCounterAsync(db, 2);

    expect(await db.$count(counterTable)).toBe(2);
});

test("overlapping the same writes with Promise.all rejects with SQLITE_BUSY even in WAL mode", async () => {
    const db = await setupAsync();
    await db.insert(counterTable).values({ id: 1, count: 10 });

    const first = insertCounterAsync(db, 2);
    const second = insertCounterAsync(db, 3);
    await expect(Promise.all([first, second])).rejects.toMatchObject({
        code: "SQLITE_BUSY",
    });

    // Promise.all rejects early. It doesn't cancel the writer holding the lock.
    await first;
    expect(
        await db.select().from(counterTable).orderBy(counterTable.id),
    ).toEqual([
        { id: 1, count: 10 },
        { id: 2, count: 0 },
    ]);
});

async function insertCounterAsync(db: Database, id: number) {
    await db.transaction(async (tx) => {
        await tx.insert(counterTable).values({ id, count: 0 });
    });
}

async function setupAsync() {
    const db = await createTestDatabaseAsync(createTestDirectory());
    onTestFinished(() => db.$client.close());
    return db;
}
