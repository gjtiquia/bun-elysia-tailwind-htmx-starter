import { Database } from "bun:sqlite";
import { expect, test } from "bun:test";
import {
    copyFileSync,
    existsSync,
    mkdirSync,
    readdirSync,
    symlinkSync,
} from "node:fs";
import { join } from "node:path";
import { createBackupProject } from "../../../tests/support/backup-project";
import { backupName, confirm, readScore, writeScore } from "./restore-fixture";

test("recover committed WAL rows in the safety copy, not in the restored database", async () => {
    const { cwd, dbFilename, backups, runAsync } = createBackupProject();
    mkdirSync(backups, { recursive: true });
    writeScore(join(backups, backupName), 1);

    // Freeze the main file and uncheckpointed WAL together, as left after a crash.
    const source = join(cwd, "writer.sqlite");
    writeScore(source, 2);
    using db = new Database(source);
    db.exec("PRAGMA journal_mode=WAL; UPDATE scores SET points = 3");
    copyFileSync(source, dbFilename);
    copyFileSync(source + "-wal", dbFilename + "-wal");

    const restored = await runAsync(["db:restore", backupName], confirm);
    expect(restored.code, restored.stderr).toBe(0);
    const directory = join(cwd, "data/before-restore");
    expect(readScore(join(directory, readdirSync(directory)[0]))).toBe(3);
    expect(readScore(dbFilename)).toBe(1);
});

test("restore refuses an open WAL database even after confirmation", async () => {
    const { dbFilename, backups, runAsync } = createBackupProject();
    mkdirSync(backups, { recursive: true });
    writeScore(join(backups, backupName), 1);
    writeScore(dbFilename, 2);
    using live = new Database(dbFilename);
    live.exec("PRAGMA journal_mode=WAL; INSERT INTO scores VALUES (3)");
    const result = await runAsync(["db:restore", backupName], confirm);
    expect(result.code).toBe(1);
    expect(live.query("SELECT SUM(points) FROM scores").get()).toEqual({
        "SUM(points)": 5,
    });
});

test("reject a readable database that fails SQLite integrity_check", async () => {
    const { dbFilename, backups, runAsync } = createBackupProject();
    mkdirSync(backups, { recursive: true });
    const path = join(backups, backupName);
    writeScore(path, 1);
    const bytes = await Bun.file(path).bytes();
    // The SQLite header stores the freelist page count at offset 36 (big endian).
    new DataView(bytes.buffer, bytes.byteOffset).setUint32(36, 5);
    await Bun.write(path, bytes);
    expect(readScore(path)).toBe(1);

    const result = await runAsync(["db:restore", backupName], confirm);
    expect(result.code).toBe(1);
    expect(result.stderr).toContain("integrity check");
    expect(existsSync(dbFilename)).toBe(false);
});

test("a missing symlink target must not become the active database via --output", async () => {
    const { cwd, dbFilename, backups, runAsync } = createBackupProject();
    mkdirSync(backups, { recursive: true });
    writeScore(join(backups, backupName), 1);

    const target = join(cwd, "missing.sqlite");
    symlinkSync(target, dbFilename);
    const result = await runAsync([
        "db:restore",
        backupName,
        "--output",
        target,
    ]);
    expect(result.code).toBe(1);
    expect(existsSync(dbFilename)).toBe(false);
});
