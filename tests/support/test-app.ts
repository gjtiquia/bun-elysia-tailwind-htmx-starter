import { onTestFinished } from "bun:test";
import { createServer as createMailbox } from "emulates/resend/server";
import type { DatabaseService } from "../../src/db";
import { createAuthService } from "../../src/features/auth/service";
import {
    createEmailService,
    type EmailService,
} from "../../src/features/email/service";
import {
    createChatService,
    type ChatService,
} from "../../src/features/realtime/chat";
import {
    createLocalStorageService,
    type StorageService,
} from "../../src/lib/bun-storage";
import router, { type Services } from "../../src/router";
import { createTestDatabaseServiceAsync } from "./test-database";
import { createTestDirectory } from "./test-directory";

interface TestAppOptions {
    environment?: string;
    db?: DatabaseService;
    storage?: StorageService;
    chat?: ChatService;
    email?: EmailService;
    origin?: string;
    trustedOrigins?: string[];
    isRateLimitEnabled?: boolean;
}

export async function createTestAppAsync(options: TestAppOptions = {}) {
    const db =
        options.db ??
        (await createTestDatabaseServiceAsync(createTestDirectory()));
    if (!options.db) onTestFinished(() => db.$client.close());

    const storage =
        options.storage ?? createLocalStorageService(createTestDirectory());
    const chat = options.chat ?? createChatService();

    let email = options.email;
    let mailboxUrl: string | undefined;
    if (!email) {
        const mailbox = await createMailbox();
        onTestFinished(() => mailbox.close());
        mailboxUrl = mailbox.url;
        email = createEmailService(
            "re_fixture",
            "starter@example.test",
            mailboxUrl,
        );
    }

    const auth = createAuthService(db, email, {
        origin: options.origin ?? "http://localhost",
        secret: crypto.randomUUID(),
        trustedOrigins: options.trustedOrigins,
        isRateLimitEnabled: options.isRateLimitEnabled ?? false,
    });

    const services: Services = { db, storage, auth, chat };
    const app = router(services, options.environment);
    return { app, services, mailboxUrl };
}
