import { Elysia } from "elysia";
import type { Database } from "../../db";
import type { Storage } from "../../lib/bun-storage";
import * as health from "./health";
import * as count from "./count";
import images from "./images/_router";

export default function router(db: Database, storage: Storage) {
    return new Elysia({ prefix: "/api" })
        .get("/health", () => health.GET())
        .get("/count", () => count.GET(db))
        .use(images(db, storage));
}
