import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createTestDatabaseServiceAsync } from "../support/test-database";
import { createServer as createMailbox } from "emulates/resend/server";
import { Elysia } from "elysia";
import {
    createChatService,
    startServerMessages,
} from "../../src/features/realtime/chat";
import { createAuthService } from "../../src/features/auth/service";
import { createEmailService } from "../../src/features/email/service";
import router, { type Services } from "../../src/router";
import { createFileResponseAsync } from "../../src/lib/bun-storage/file-response";
import {
    createLocalStorageService,
    createS3StorageService,
} from "../../src/lib/bun-storage";

const directory = mkdtempSync(join(tmpdir(), "starter-browser-"));
const db = await createTestDatabaseServiceAsync(directory);
process.on("SIGTERM", () => process.exit(0));
process.on("exit", () => {
    db.$client.close();
    rmSync(directory, { recursive: true, force: true });
});

const storage = await createTestStorageServiceAsync();
const mailbox = await createMailbox();
const email = createEmailService(
    "re_fixture",
    "starter@example.test",
    mailbox.url,
);
// Bind first so the OS chooses an available port for this test run.
const listener = new Elysia().listen({
    hostname: "127.0.0.1",
    port: Number(process.env.BROWSER_TEST_PORT ?? 0),
    reusePort: false,
});
const server = listener.server;
if (!server) throw new Error("Missing test server");
const auth = createAuthService(db, email, {
    origin: server.url.origin,
    secret: crypto.randomUUID(),
    isRateLimitEnabled: false,
});
const chat = createChatService();
const services: Services = { db, storage, auth, chat };
const app = router(services, process.env.NODE_ENV);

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

async function createTestStorageServiceAsync() {
    if (process.env.BROWSER_TEST_S3 === "1") {
        const { createServer } = await import("emulates/s3/server");
        const server = await createServer({
            authentication: "strict",
            buckets: ["fixtures"],
            credentials: { fixture: "fixture-secret" },
        });

        return createS3StorageService({
            endpoint: server.url,
            region: "us-east-1",
            bucket: "fixtures",
            prefix: "starter/files",
            accessKeyId: "fixture",
            secretAccessKey: "fixture-secret",
        });
    }

    return createLocalStorageService(join(directory, "data"));
}
