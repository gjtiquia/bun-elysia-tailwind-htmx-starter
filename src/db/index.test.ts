import { expect, onTestFinished, test } from "bun:test";
import { createTestDatabaseAsync } from "../../tests/support/test-database";
import { createTestDirectory } from "../../tests/support/test-directory";

test("local databases use WAL and enforce foreign keys", async () => {
    const db = await createTestDatabaseAsync(createTestDirectory());
    onTestFinished(() => db.$client.close());

    expect(await db.values("PRAGMA journal_mode")).toEqual([["wal"]]);
    expect(await db.values("PRAGMA foreign_keys")).toEqual([[1]]);
});
