import { expect, onTestFinished, test } from "bun:test";
import { join } from "node:path";
import { createTestDatabaseFile } from "../../tests/support/test-database";
import { createTestDirectory } from "../../tests/support/test-directory";
import { createDatabaseServiceAsync } from "./index";

test("local databases use WAL and enforce foreign keys", async () => {
    const filename = createTestDatabaseFile(createTestDirectory());
    const { data: db, error } = await createDatabaseServiceAsync(filename);
    if (error) throw error;
    onTestFinished(() => db.$client.close());

    expect(await db.values("PRAGMA journal_mode")).toEqual([["wal"]]);
    expect(await db.values("PRAGMA foreign_keys")).toEqual([[1]]);
});

test("a missing database returns setup instructions without creating a file", async () => {
    const filename = join(createTestDirectory(), "missing.sqlite");
    const { data, error } = await createDatabaseServiceAsync(filename);

    expect(data).toBeNull();
    expect(error?.message).toContain(filename);
    expect(error?.message).toContain("bun run db:push");
    expect(await Bun.file(filename).exists()).toBe(false);
});
