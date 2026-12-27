import { createClient } from "@libsql/client";
import { Database } from "bun:sqlite";
import { expect, test } from "bun:test";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { createBackupProject } from "../../tests/support/backup-project";

test("a standalone live backup includes committed WAL rows, not pending or later writes", async () => {
    const { dbFilename, backups, runAsync } = createBackupProject();
    const client = createClient({ url: pathToFileURL(dbFilename).href });
    try {
        await client.executeMultiple(`
            PRAGMA journal_mode = WAL;
            CREATE TABLE scores (points INTEGER);
            INSERT INTO scores VALUES (100);
        `);
        const tx = await client.transaction("write");
        await tx.execute("INSERT INTO scores VALUES (200)");
        const first = await runAsync(["db:backup"]);
        expect(first.code, first.stderr).toBe(0);
        await tx.commit();
        const second = await runAsync(["db:backup"]);
        expect(second.code, second.stderr).toBe(0);

        const names = readdirSync(backups).sort();
        expect(names).toHaveLength(2);
        expect(first.stdout).toContain(names[0]);
        using snapshot = new Database(join(backups, names[0]), {
            readonly: true,
        });
        expect(snapshot.query("PRAGMA integrity_check").get()).toEqual({
            integrity_check: "ok",
        });
        expect(snapshot.query("SELECT * FROM scores").all()).toEqual([
            { points: 100 },
        ]);
    } finally {
        client.close();
    }
});

test("missing or corrupt sources don't produce backups or leave temporary files", async () => {
    const { dbFilename, backups, runAsync } = createBackupProject();
    expect((await runAsync(["db:backup"])).code).toBe(1);
    expect(existsSync(dbFilename)).toBe(false);
    await Bun.write(dbFilename, "not sqlite");
    expect((await runAsync(["db:backup"])).code).toBe(1);
    expect(readdirSync(backups)).toEqual([]);
});

test("list only the newest ten backups, not unrelated files", async () => {
    const { backups, runAsync } = createBackupProject();
    const names = Array.from(
        { length: 12 },
        (_, i) =>
            `2026-01-01T12-00-${String(i).padStart(2, "0")}.000Z-12345678.sqlite`,
    );
    for (const name of [...names, "unrelated.sqlite", "notes.txt"]) {
        await Bun.write(join(backups, name), "fixture");
    }
    const result = await runAsync(["db:backup:list"]);
    expect(result.code, result.stderr).toBe(0);
    expect(result.stdout.trim().split("\n")).toEqual(
        names.reverse().slice(0, 10),
    );
});

test("a storage misconfiguration or failed write never reports success", async () => {
    const { dbFilename, backups, runAsync } = createBackupProject();
    using db = new Database(dbFilename);
    db.exec("CREATE TABLE scores (points INTEGER)");
    for (const provider of ["s33", "s3"]) {
        const result = await runAsync(["db:backup"], {
            env: { BACKUP_STORAGE: provider },
        });
        expect(result.code).toBe(1);
        expect(existsSync(backups)).toBe(false);
    }

    await Bun.write(backups, "not a directory");
    const result = await runAsync(["db:backup"]);
    expect(result.code).toBe(1);
    expect(result.stdout).not.toContain("Backup created");
    expect(await Bun.file(backups).text()).toBe("not a directory");
});
