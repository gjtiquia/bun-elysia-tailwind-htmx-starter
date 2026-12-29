import "dotenv/config";
import { defineConfig } from "drizzle-kit";
import { pathToFileURL } from "node:url";
import { requiredEnv } from "./src/lib/env";

export default defineConfig({
    out: "./drizzle",
    schema: "./src/db/schema.ts",
    dialect: "sqlite",
    dbCredentials: {
        url: pathToFileURL(requiredEnv("DB_FILE_NAME")).href,
    },
});
