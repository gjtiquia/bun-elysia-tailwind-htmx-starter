import { Database } from "bun:sqlite";
import { expect, test } from "bun:test";
import { createServer } from "emulates/s3/server";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { createS3StorageService } from "../../../src/lib/bun-storage";
import { createBackupProject } from "../../../tests/support/backup-project";

test("back up on one machine and inspect a separate copy using different S3 credentials", async () => {
    const server = await createServer({
        authentication: "strict",
        buckets: ["shared"],
        credentials: { writer: "write-secret", reader: "read-secret" },
    });
    const env = {
        BACKUP_STORAGE: "s3",
        S3_ENDPOINT: server.url,
        S3_REGION: "us-east-1",
        S3_BUCKET: "shared",
        S3_PREFIX: "recipes",
        S3_ACCESS_KEY_ID: "writer",
        S3_SECRET_ACCESS_KEY: "write-secret",
    };
    const reader = {
        ...env,
        S3_ACCESS_KEY_ID: "reader",
        S3_SECRET_ACCESS_KEY: "read-secret",
    };

    try {
        const production = createBackupProject();
        const dev = createBackupProject();
        using db = new Database(production.dbFilename);
        db.exec(
            "CREATE TABLE scores (points INTEGER); INSERT INTO scores VALUES (42)",
        );

        const result = await production.runAsync(["db:backup"], { env });
        expect(result.code, result.stderr).toBe(0);
        expect(existsSync(production.backups)).toBe(false);

        const listing = await dev.runAsync(["db:backup:list"], { env: reader });
        expect(listing.code, listing.stderr).toBe(0);
        const filename = listing.stdout.trim();
        expect(result.stdout).toContain(filename);
        const restored = await dev.runAsync(
            ["db:restore", filename, "--output", "data/prod.sqlite"],
            { env: reader },
        );
        expect(restored.code, restored.stderr).toBe(0);
        expect(existsSync(dev.dbFilename)).toBe(false);
        using local = new Database(join(dev.cwd, "data/prod.sqlite"), {
            readwrite: true,
            create: false,
        });
        expect(local.query("SELECT * FROM scores").get()).toEqual({
            points: 42,
        });
        local.exec("DELETE FROM scores");
        expect(db.query("SELECT * FROM scores").get()).toEqual({ points: 42 });

        const other = await dev.runAsync(
            ["db:restore", filename, "--output", "other.sqlite"],
            {
                env: { ...reader, S3_PREFIX: "different-project" },
            },
        );
        expect(other.code).toBe(1);
        expect(existsSync(join(dev.cwd, "other.sqlite"))).toBe(false);

        const rejected = await production.runAsync(["db:backup"], {
            env: { ...env, S3_SECRET_ACCESS_KEY: "wrong" },
        });
        expect(rejected.code).toBe(1);
        expect(existsSync(production.backups)).toBe(false);
    } finally {
        await server.close();
    }
});

test("list across S3 pages without crossing project or file prefixes", async () => {
    const server = await createServer({
        authentication: "strict",
        buckets: ["shared"],
        credentials: { fixture: "fixture-secret" },
    });
    const options = {
        endpoint: server.url,
        region: "us-east-1",
        bucket: "shared",
        accessKeyId: "fixture",
        secretAccessKey: "fixture-secret",
    };
    try {
        const storage = createS3StorageService({
            ...options,
            prefix: "a/backups",
        });
        const keys = Array.from(
            { length: 1001 },
            (_, i) =>
                `2026-01-01T00-00-00.000Z-${String(i).padStart(8, "0")}.sqlite`,
        );
        for (let start = 0; start < keys.length; start += 25) {
            await Promise.all(
                keys.slice(start, start + 25).map(async (name) => {
                    const { data: file, error } = storage.file(name);
                    if (error) throw error;
                    await file.write("fixture");
                }),
            );
        }

        const name = "2027-01-01T00-00-00.000Z-12345678.sqlite";
        for (const prefix of ["a/files", "b/backups"]) {
            const { data: file, error } = createS3StorageService({
                ...options,
                prefix,
            }).file(name);
            if (error) throw error;
            await file.write(prefix);
        }

        const dev = createBackupProject();
        const result = await dev.runAsync(["db:backup:list"], {
            env: {
                BACKUP_STORAGE: "s3",
                S3_ENDPOINT: server.url,
                S3_REGION: options.region,
                S3_BUCKET: options.bucket,
                S3_ACCESS_KEY_ID: options.accessKeyId,
                S3_SECRET_ACCESS_KEY: options.secretAccessKey,
                S3_PREFIX: "a",
            },
        });
        expect(result.code, result.stderr).toBe(0);
        expect(result.stdout.trim().split("\n")).toEqual(
            keys.reverse().slice(0, 10),
        );
    } finally {
        await server.close();
    }
});
