import "dotenv/config";
import { createAuthConfig } from "../auth.config";
import { createAppEmailService } from "../email.config";
import { createAuthService } from "./features/auth/service";
import {
    createChatService,
    startServerMessages,
} from "./features/realtime/chat";
import { createDatabaseServiceAsync } from "./db";
import { requiredEnv } from "./lib/env";
import { logger } from "./lib/logger";
import { getDevelopmentHosts } from "./features/server/dev-hosts";
import { listenOnHosts, listenOnPort } from "./features/server/listen";
import router, { type Services } from "./router";
import { createAppStorageService } from "../storage.config";

const environment = process.env.NODE_ENV;
const devHosts =
    environment === "development"
        ? getDevelopmentHosts(process.argv.includes("--network"))
        : undefined;

const dbFilename = requiredEnv("DB_FILE_NAME");

const storage = createAppStorageService();
const email = createAppEmailService();

const { data: db, error: dbError } =
    await createDatabaseServiceAsync(dbFilename);
if (dbError) {
    logger.error("Database startup failed", dbError);
    process.exit(1);
}

// for easier debugging
logger.log("🦊 DATABASE:", dbFilename);

// A starter copy may not have Git installed or a first commit yet.
if (!process.env.VERSION) {
    const revision = await Bun.$`git rev-parse --short HEAD`.quiet().nothrow();
    process.env.VERSION =
        revision.exitCode === 0 ? revision.text().trim() : String(Date.now());
}

// for invalidating static file cache
logger.log("🦊 VERSION:", process.env.VERSION);

const chat = createChatService();
const preferredPort = Number(process.env.PORT ?? 3000);
const serverError = listenOnPort(
    preferredPort,
    environment,
    (port) => {
        const origins = devHosts?.getOrigins(port) ?? [
            `http://127.0.0.1:${port}`,
        ];
        const authConfig = createAuthConfig(port, origins);
        const auth = createAuthService(db, email, authConfig);
        const services: Services = { db, storage, auth, chat };

        listenOnHosts(port, devHosts?.listeners ?? ["127.0.0.1"], () =>
            router(services, environment),
        );
        logger.log(`🦊 Elysia is running at ${origins.join(", ")}`);
    },
    process.env.DEV_PORT_FILE,
);

if (serverError) {
    db.$client.close();
    logger.error("Server startup failed", serverError);
    process.exit(1);
}

startServerMessages(chat);
