import { createChat } from "../../src/features/realtime/chat";
import { createAuth } from "../../src/features/auth/service";
import type { Email } from "../../src/features/email/service";
import { onTestFinished } from "bun:test";
import router from "../../src/router";
import { createLocalStorage } from "../../src/lib/bun-storage/local";
import { createTestDatabaseAsync } from "./test-database";
import { createTestDirectory } from "./test-directory";

export async function createTestAppAsync(
    environment?: string,
    options?: {
        email: Email;
        origin?: string;
        trustedOrigins?: string[];
        isRateLimitEnabled?: boolean;
    },
) {
    const db = await createTestDatabaseAsync(createTestDirectory());
    onTestFinished(() => db.$client.close());

    const storage = createLocalStorage(createTestDirectory());
    const email = options?.email ?? {
        sendAsync: async () => new Error("No test mailbox"),
    };
    const auth = createAuth(db, email, {
        origin: options?.origin ?? "http://localhost",
        secret: crypto.randomUUID(),
        trustedOrigins: options?.trustedOrigins,
        isRateLimitEnabled: options?.isRateLimitEnabled ?? false,
    });
    const chat = createChat();
    return {
        app: router(db, storage, auth, chat, environment),
        db,
        storage,
        chat,
    };
}
