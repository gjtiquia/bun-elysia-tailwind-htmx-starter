import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createTestDatabaseAsync } from "../support/test-database";
import router from "../../src/router";
import { createLocalStorage, createS3Storage } from "../../src/lib/bun-storage";
import { requiredEnv } from "../../src/lib/env";

const directory = mkdtempSync(join(tmpdir(), "starter-browser-"));
const db = await createTestDatabaseAsync(directory);
process.on("SIGTERM", () => process.exit(0));
process.on("exit", () => {
    db.$client.close();
    rmSync(directory, { recursive: true, force: true });
});

const storage = await createTestStorageAsync();
router(db, storage, process.env.NODE_ENV).listen({
    hostname: "127.0.0.1",
    port: Number(requiredEnv("PORT")),
});

async function createTestStorageAsync() {
    if (process.env.BROWSER_TEST_S3 === "1") {
        const { createServer } = await import("emulates/s3/server");
        const server = await createServer({
            authentication: "strict",
            buckets: ["images"],
            credentials: { fixture: "fixture-secret" },
        });

        return createS3Storage({
            endpoint: server.url,
            region: "us-east-1",
            bucket: "images",
            prefix: "starter/files",
            accessKeyId: "fixture",
            secretAccessKey: "fixture-secret",
        });
    }

    return createLocalStorage(join(directory, "data"));
}
