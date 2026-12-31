import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createTestDatabaseAsync } from "../support/test-database";
import { createServer as createMailbox } from "emulates/resend/server";
import { Elysia } from "elysia";
import {
    createChat,
    startServerMessages,
} from "../../src/features/realtime/chat";
import { createAuth } from "../../src/features/auth/service";
import { createEmail } from "../../src/features/email/service";
import router from "../../src/router";
import { createFileResponseAsync } from "../../src/lib/bun-storage/file-response";
import { createLocalStorage, createS3Storage } from "../../src/lib/bun-storage";

const directory = mkdtempSync(join(tmpdir(), "starter-browser-"));
const db = await createTestDatabaseAsync(directory);
process.on("SIGTERM", () => process.exit(0));
process.on("exit", () => {
    db.$client.close();
    rmSync(directory, { recursive: true, force: true });
});

const storage = await createTestStorageAsync();
const mailbox = await createMailbox();
const email = createEmail("re_fixture", "starter@example.test", mailbox.url);
// Bind first so the OS chooses an available port for this test run.
const listener = new Elysia().listen({
    hostname: "127.0.0.1",
    port: Number(process.env.BROWSER_TEST_PORT ?? 0),
    reusePort: false,
});
const server = listener.server;
if (!server) throw new Error("Missing test server");
const auth = createAuth(db, email, {
    origin: server.url.origin,
    secret: crypto.randomUUID(),
    isRateLimitEnabled: false,
});
const chat = createChat();
const app = router(db, storage, auth, chat, process.env.NODE_ENV);

// Test server only: exercise storage even when the app has no file routes.
app.get("/api/test-download", async () => {
    const { data: file, error } = storage.file("fixture.txt");
    if (error) throw error;
    await file.write("download fixture");
    return createFileResponseAsync(file, {
        disposition: "attachment",
        signedUrlExpiresInSeconds: 60,
    });
});

listener.use(app).compile();
startServerMessages(chat);
console.log("Ready:", server.url.origin, mailbox.url);

async function createTestStorageAsync() {
    if (process.env.BROWSER_TEST_S3 === "1") {
        const { createServer } = await import("emulates/s3/server");
        const server = await createServer({
            authentication: "strict",
            buckets: ["fixtures"],
            credentials: { fixture: "fixture-secret" },
        });

        return createS3Storage({
            endpoint: server.url,
            region: "us-east-1",
            bucket: "fixtures",
            prefix: "starter/files",
            accessKeyId: "fixture",
            secretAccessKey: "fixture-secret",
        });
    }

    return createLocalStorage(join(directory, "data"));
}
