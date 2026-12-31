import { expect, onTestFinished, test } from "bun:test";
import { mkdirSync, renameSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createTestDirectory } from "../../../tests/support/test-directory";
import { openDatabaseAsync } from "../connection";

test("open the existing file the OS resolves, including literal URL characters", async () => {
    const cwd = createTestDirectory();
    const name = "scores %20?#.sqlite";
    mkdirSync(join(cwd, "actual/nested"), { recursive: true });
    symlinkSync(join(cwd, "actual/nested"), join(cwd, "link"), "dir");
    const filename = join(cwd, "actual", name);
    writeFileSync(filename, "");
    writeFileSync(join(cwd, name), "not the database");

    const { data: db, error } = await openDatabaseAsync(
        `${cwd}/link/../${name}`,
        { create: false, intMode: "bigint", journalMode: "preserve" },
    );
    if (error) throw error;
    onTestFinished(() => db.$client.close());

    expect(await db.values("PRAGMA journal_mode")).toEqual([["delete"]]);
    expect(await db.values("PRAGMA foreign_keys")).toEqual([[1n]]);
    expect(await db.values("SELECT 9223372036854775807")).toEqual([
        [9223372036854775807n],
    ]);
    expect(await Bun.file(join(cwd, name)).text()).toBe("not the database");
});

test("create: false also applies to later connections in the pool", async () => {
    const directory = createTestDirectory();
    const filename = join(directory, "existing.sqlite");
    writeFileSync(filename, "");
    const { data: db, error } = await openDatabaseAsync(filename, {
        create: false,
        journalMode: "preserve",
    });
    if (error) throw error;
    onTestFinished(() => db.$client.close());

    // Hold the first connection so the pool must open another one.
    const reader = await db.$client.transaction("read");
    try {
        renameSync(filename, join(directory, "moved.sqlite"));
        await expect(db.$client.execute("SELECT 1")).rejects.toThrow();
        expect(await Bun.file(filename).exists()).toBe(false);
    } finally {
        reader.close();
    }
});

test("reject embedded NUL rather than opening the truncated filename", async () => {
    const filename = join(createTestDirectory(), "target.sqlite");
    writeFileSync(filename, "");
    const { data, error } = await openDatabaseAsync(`${filename}\0suffix`, {
        create: false,
    });
    expect(data).toBeNull();
    expect(error).toBeInstanceOf(Error);
});
