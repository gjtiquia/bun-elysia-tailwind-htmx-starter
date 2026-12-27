import { expect, onTestFinished, test } from "bun:test";
import { join } from "node:path";
import { createTestDatabaseAsync } from "../../tests/support/test-database";
import { createTestDirectory } from "../../tests/support/test-directory";
import { createDatabaseAsync } from "./index";

test("a missing database returns setup instructions without creating a file", async () => {
    const filename = join(createTestDirectory(), "missing.sqlite");
    const { data, error } = await createDatabaseAsync(filename);

    expect(data).toBeNull();
    expect(error?.message).toContain(filename);
    expect(error?.message).toContain("bun run db:push");
    expect(await Bun.file(filename).exists()).toBe(false);
});

test("invalid paths return the filesystem error even if no promise was created", async () => {
    const { data, error } = await createDatabaseAsync("invalid\0path");
    expect(data).toBeNull();
    expect(error).toBeInstanceOf(Error);
});

test("local databases use WAL and enforce foreign keys", async () => {
    const db = await createTestDatabaseAsync(createTestDirectory());
    onTestFinished(() => db.$client.close());

    expect(await db.values("PRAGMA journal_mode")).toEqual([["wal"]]);
    expect(await db.values("PRAGMA foreign_keys")).toEqual([[1]]);
});
