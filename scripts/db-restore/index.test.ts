import { expect, test } from "bun:test";
import { copyFileSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { createBackupProject } from "../../tests/support/backup-project";
import {
    backupName,
    confirm,
    readScore,
    writeScore,
} from "./tests/restore-fixture";

test("restore requires confirmation and keeps an independent copy of the previous database", async () => {
    const { cwd, dbFilename, backups, runAsync } = createBackupProject();
    mkdirSync(backups, { recursive: true });
    writeScore(join(backups, backupName), 1);
    writeScore(dbFilename, 2);

    expect((await runAsync(["db:restore", backupName])).code).toBe(1);
    expect(readScore(dbFilename)).toBe(2);

    const restored = await runAsync(["db:restore", backupName], confirm);
    expect(restored.code, restored.stderr).toBe(0);
    expect(readScore(dbFilename)).toBe(1);

    const directory = join(cwd, "data/before-restore");
    expect(readScore(join(directory, readdirSync(directory)[0]))).toBe(2);
});

test("missing, empty or corrupt downloads and invalid arguments leave the target alone", async () => {
    const { dbFilename, backups, runAsync } = createBackupProject();
    writeScore(dbFilename, 2);
    for (const content of [undefined, "", "broken"]) {
        if (content !== undefined)
            await Bun.write(join(backups, backupName), content);
        const result = await runAsync(["db:restore", backupName], confirm);
        expect(result.code).toBe(1);
        expect(readScore(dbFilename)).toBe(2);
    }
    writeScore(join(backups, "other.sqlite"), 1);
    copyFileSync(join(backups, "other.sqlite"), join(backups, backupName));
    for (const args of [
        [],
        ["other.sqlite"],
        ["../other.sqlite"],
        [backupName, "--output"],
        [backupName, "--outpt", "other"],
    ]) {
        expect((await runAsync(["db:restore", ...args], confirm)).code).toBe(1);
    }
    expect(readScore(dbFilename)).toBe(2);
});

test("--output cannot create the configured database without confirmation", async () => {
    const { dbFilename, backups, runAsync } = createBackupProject();
    mkdirSync(backups, { recursive: true });
    writeScore(join(backups, backupName), 1);

    const result = await runAsync([
        "db:restore",
        backupName,
        "--output",
        "./example.sqlite",
    ]);
    expect(result.code).toBe(1);
    expect(existsSync(dbFilename)).toBe(false);
});

test("restore into a new file without replacing an existing output or inheriting orphaned WAL data", async () => {
    const { cwd, dbFilename, backups, runAsync } = createBackupProject();
    mkdirSync(backups, { recursive: true });
    writeScore(join(backups, backupName), 1);
    writeScore(dbFilename, 2);

    const output = join(cwd, "local copy.sqlite");
    const result = await runAsync([
        "db:restore",
        backupName,
        "--output",
        output,
    ]);
    expect(result.code, result.stderr).toBe(0);
    expect(readScore(output)).toBe(1);
    const overwrite = await runAsync(
        ["db:restore", backupName, "--output", dbFilename],
        confirm,
    );
    expect(overwrite.code).toBe(1);
    expect(readScore(dbFilename)).toBe(2);

    const orphan = join(cwd, "missing.sqlite");
    await Bun.write(orphan + "-wal", "old");
    const withOrphanedWal = await runAsync([
        "db:restore",
        backupName,
        "--output",
        orphan,
    ]);
    expect(withOrphanedWal.code).toBe(1);
    expect(existsSync(orphan)).toBe(false);
});
