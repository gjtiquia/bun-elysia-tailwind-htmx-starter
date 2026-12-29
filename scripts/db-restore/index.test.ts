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
import { createBackupProject } from "../../tests/support/backup-project";

const name = "2026-01-01T12-00-00.000Z-12345678.sqlite";
const confirm = { input: "restore\n" };

test("restore requires confirmation and keeps an independent copy of the previous database", async () => {
    const { cwd, dbFilename, backups, runAsync } = createBackupProject();
    mkdirSync(backups, { recursive: true });
    writeScore(join(backups, name), 1);
    writeScore(dbFilename, 2);

    expect((await runAsync(["db:restore", name])).code).toBe(1);
    expect(readScore(dbFilename)).toBe(2);

    const restored = await runAsync(["db:restore", name], confirm);
    expect(restored.code, restored.stderr).toBe(0);
    expect(readScore(dbFilename)).toBe(1);

    const directory = join(cwd, "data/before-restore");
    expect(readScore(join(directory, readdirSync(directory)[0]))).toBe(2);
});

test("recover committed WAL rows in the safety copy, not in the restored database", async () => {
    const { cwd, dbFilename, backups, runAsync } = createBackupProject();
    mkdirSync(backups, { recursive: true });
    writeScore(join(backups, name), 1);

    // Freeze the main file and uncheckpointed WAL together, as left after a crash.
    const source = join(cwd, "writer.sqlite");
    writeScore(source, 2);
    using db = new Database(source);
    db.exec("PRAGMA journal_mode=WAL; UPDATE scores SET points = 3");
    copyFileSync(source, dbFilename);
    copyFileSync(source + "-wal", dbFilename + "-wal");

    const restored = await runAsync(["db:restore", name], confirm);
    expect(restored.code, restored.stderr).toBe(0);
    const directory = join(cwd, "data/before-restore");
    expect(readScore(join(directory, readdirSync(directory)[0]))).toBe(3);
    expect(readScore(dbFilename)).toBe(1);
});

test("restore refuses an open WAL database even after confirmation", async () => {
    const { dbFilename, backups, runAsync } = createBackupProject();
    mkdirSync(backups, { recursive: true });
    writeScore(join(backups, name), 1);
    writeScore(dbFilename, 2);
    using live = new Database(dbFilename);
    live.exec("PRAGMA journal_mode=WAL; INSERT INTO scores VALUES (3)");
    const result = await runAsync(["db:restore", name], confirm);
    expect(result.code).toBe(1);
    expect(live.query("SELECT SUM(points) FROM scores").get()).toEqual({
        "SUM(points)": 5,
    });
});

test("missing, empty or corrupt downloads and invalid arguments leave the target alone", async () => {
    const { dbFilename, backups, runAsync } = createBackupProject();
    writeScore(dbFilename, 2);
    for (const content of [undefined, "", "broken"]) {
        if (content !== undefined)
            await Bun.write(join(backups, name), content);
        const result = await runAsync(["db:restore", name], confirm);
        expect(result.code).toBe(1);
        expect(readScore(dbFilename)).toBe(2);
    }
    writeScore(join(backups, "other.sqlite"), 1);
    copyFileSync(join(backups, "other.sqlite"), join(backups, name));
    for (const args of [
        [],
        ["other.sqlite"],
        ["../other.sqlite"],
        [name, "--output"],
        [name, "--outpt", "other"],
    ]) {
        expect((await runAsync(["db:restore", ...args], confirm)).code).toBe(1);
    }
    expect(readScore(dbFilename)).toBe(2);
});

test("reject a readable database that fails SQLite integrity_check", async () => {
    const { dbFilename, backups, runAsync } = createBackupProject();
    mkdirSync(backups, { recursive: true });
    const path = join(backups, name);
    writeScore(path, 1);
    const bytes = await Bun.file(path).bytes();
    // The SQLite header stores the freelist page count at offset 36 (big endian).
    new DataView(bytes.buffer, bytes.byteOffset).setUint32(36, 5);
    await Bun.write(path, bytes);
    expect(readScore(path)).toBe(1);

    const result = await runAsync(["db:restore", name], confirm);
    expect(result.code).toBe(1);
    expect(result.stderr).toContain("integrity check");
    expect(existsSync(dbFilename)).toBe(false);
});

test("--output cannot create the configured database without confirmation", async () => {
    const { dbFilename, backups, runAsync } = createBackupProject();
    mkdirSync(backups, { recursive: true });
    writeScore(join(backups, name), 1);

    const result = await runAsync([
        "db:restore",
        name,
        "--output",
        "./example.sqlite",
    ]);
    expect(result.code).toBe(1);
    expect(existsSync(dbFilename)).toBe(false);
});

test("a missing symlink target must not become the active database via --output", async () => {
    const { cwd, dbFilename, backups, runAsync } = createBackupProject();
    mkdirSync(backups, { recursive: true });
    writeScore(join(backups, name), 1);

    const target = join(cwd, "missing.sqlite");
    symlinkSync(target, dbFilename);
    const result = await runAsync(["db:restore", name, "--output", target]);
    expect(result.code).toBe(1);
    expect(existsSync(dbFilename)).toBe(false);
});

test("restore into a new file without replacing an existing output or inheriting orphaned WAL data", async () => {
    const { cwd, dbFilename, backups, runAsync } = createBackupProject();
    mkdirSync(backups, { recursive: true });
    writeScore(join(backups, name), 1);
    writeScore(dbFilename, 2);

    const output = join(cwd, "local copy.sqlite");
    const result = await runAsync(["db:restore", name, "--output", output]);
    expect(result.code, result.stderr).toBe(0);
    expect(readScore(output)).toBe(1);
    expect(
        (await runAsync(["db:restore", name, "--output", dbFilename], confirm))
            .code,
    ).toBe(1);
    expect(readScore(dbFilename)).toBe(2);

    const orphan = join(cwd, "missing.sqlite");
    await Bun.write(orphan + "-wal", "old");
    expect(
        (await runAsync(["db:restore", name, "--output", orphan])).code,
    ).toBe(1);
    expect(existsSync(orphan)).toBe(false);
});

function writeScore(path: string, points: number) {
    using db = new Database(path);
    db.exec("CREATE TABLE scores (points INTEGER)");
    db.query("INSERT INTO scores VALUES (?)").run(points);
}

function readScore(path: string) {
    using db = new Database(path, { readonly: true });
    const score = db
        .query<{ points: number }, []>("SELECT points FROM scores")
        .get();
    return score?.points;
}
