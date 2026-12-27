import "dotenv/config";
import { createDatabaseAsync } from "./db";
import { requiredEnv } from "./lib/env";
import { tryCatchSync } from "./lib/try-catch";
import router from "./router";
import { createLocalStorage, createS3Storage } from "./storage";

const dbFilename = requiredEnv("DB_FILE_NAME");

const storage = createLocalStorage("data");
// const storage = createS3Storage({
//     endpoint: requiredEnv("S3_ENDPOINT"),
//     region: requiredEnv("S3_REGION"),
//     bucket: requiredEnv("S3_BUCKET"),
//     accessKeyId: requiredEnv("S3_ACCESS_KEY_ID"),
//     secretAccessKey: requiredEnv("S3_SECRET_ACCESS_KEY"),
// });

const { data: db, error: dbError } = await createDatabaseAsync(dbFilename);
if (dbError) {
    console.error(dbError);
    process.exit(1);
}

// for easier debugging
console.log("🦊 DATABASE:", dbFilename);

// A starter copy may not have Git installed or a first commit yet.
if (!process.env.VERSION) {
    const revision = await Bun.$`git rev-parse --short HEAD`.quiet().nothrow();
    process.env.VERSION =
        revision.exitCode === 0 ? revision.text().trim() : String(Date.now());
}

// for invalidating static file cache
console.log("🦊 VERSION:", process.env.VERSION);

const { data: app, error: serverError } = tryCatchSync(() =>
    router(db, storage).listen({
        hostname: "127.0.0.1",
        port: Number(process.env.PORT ?? 3000),
    }),
);

if (serverError) {
    db.$client.close();
    console.error(serverError);
    process.exit(1);
}

console.log(
    `🦊 Elysia is running at ${app.server?.hostname}:${app.server?.port}`,
);
