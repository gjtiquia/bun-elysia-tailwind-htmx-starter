import { statSync } from "node:fs";
import { backup, DatabaseSync } from "node:sqlite";
import { tryCatchAsync, tryCatchSync } from "../../src/lib/try-catch";

export function createBackupFilename() {
    // A second process can start in the same millisecond.
    const timestamp = new Date().toISOString().replaceAll(":", "-");
    return `${timestamp}-${crypto.randomUUID().slice(0, 8)}.sqlite`;
}

export function isBackupFilename(name: string) {
    return /^\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}\.\d{3}Z-[a-f0-9]{8}\.sqlite$/.test(
        name,
    );
}

export async function createSnapshotAsync(
    source: string,
    destination: string,
    options = { requireExclusive: false },
): Promise<Error | null> {
    // SQLite would happily create a new, empty database for a mistyped source.
    const { data: file, error: statError } = tryCatchSync(() =>
        statSync(source),
    );
    if (statError) return statError;
    if (!file.isFile() || !file.size)
        return new Error(`Not a database: ${source}`);

    const { error } = await tryCatchAsync(async () => {
        // A closed WAL database may need SQLite to recreate its sidecars.
        using db = new DatabaseSync(source);
        if (options.requireExclusive) {
            // Refuse a busy target before saving the pre-restore copy.
            db.exec("PRAGMA locking_mode=EXCLUSIVE; BEGIN EXCLUSIVE; ROLLBACK");
        }
        await backup(db, destination);

        // Keep the snapshot portable without a -wal or -shm file.
        using snapshot = new DatabaseSync(destination);
        snapshot.exec("PRAGMA journal_mode=DELETE");
    });
    if (error) return error;

    return verifySnapshot(destination);
}

export function verifySnapshot(filename: string): Error | null {
    const { data: rows, error } = tryCatchSync(() => {
        using db = new DatabaseSync(filename, { readOnly: true });
        return db.prepare("PRAGMA integrity_check").all();
    });
    if (error) return error;
    // SQLite also accepts an empty file as a new database.
    if (
        !Bun.file(filename).size ||
        rows.length !== 1 ||
        rows[0].integrity_check !== "ok"
    ) {
        return new Error("SQLite snapshot failed its integrity check");
    }

    return null;
}
